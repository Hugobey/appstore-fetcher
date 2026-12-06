import fs from "node:fs";
import net from "node:net";
import puppeteer from "puppeteer-core";

const sessionDir = process.argv[2];
const chromePath = process.argv[3];
const portFile = `${sessionDir}/port`;

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: false,
  userDataDir: sessionDir,
  defaultViewport: null,
  args: ["--no-first-run", "--no-default-browser-check", "--window-size=1280,900"],
});
const page = await browser.newPage();
let chain = Promise.resolve();

function enqueue(work) {
  const run = chain.then(work, work);
  chain = run.then(() => {}, () => {});
  return run;
}

function kindOf(url) {
  if (url.includes("/login") || url.includes("account.proton.me")) {
    return "login";
  }
  if (url.includes("mail.proton.me") && url.includes("/u/")) {
    return "inbox";
  }
  return "other";
}

async function openMail() {
  if (!page.url().includes("mail.proton.me")) {
    await page.goto("https://mail.proton.me/u/0/inbox", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  }
}

async function inboxReady() {
  const url = page.url();
  if (kindOf(url) !== "inbox") {
    return false;
  }
  return Boolean(await page.$('[data-testid="sidebar:compose"]'));
}

async function waitForInbox(ms) {
  await openMail();
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await inboxReady()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

async function clickTestId(id) {
  const handle = await page.waitForSelector(`[data-testid="${id}"]`, { timeout: 15000 });
  await handle.click();
}

async function clickLabel(pattern) {
  const buttons = await page.$$("button");
  for (const button of buttons) {
    const label = await page.evaluate((element) => element.innerText || element.getAttribute("aria-label") || "", button);
    if (pattern.test(label.trim())) {
      await button.click();
      return true;
    }
  }
  return false;
}

async function typeBody(text) {
  for (const frame of page.frames()) {
    const editable = await frame.$('[contenteditable="true"]').catch(() => null);
    if (!editable) {
      continue;
    }
    await editable.click();
    await editable.type(text, { delay: 5 });
    return;
  }
  await page.keyboard.type(text, { delay: 5 });
}

async function sendDelivery(address, token) {
  await clickTestId("sidebar:compose");
  const to = await page.waitForSelector(
    '[data-testid="composer:to-input"], [data-testid="composer:to"] input, input[placeholder*="To" i]',
    { timeout: 15000 },
  );
  await to.click();
  await to.type(address, { delay: 8 });
  await page.keyboard.press("Enter");
  const subject = await page.waitForSelector('[data-testid="composer:subject"], input[placeholder*="Subject" i]', { timeout: 10000 });
  await subject.click();
  await subject.type("Delivery check");
  await typeBody(
    `Delivery check ${token}\nAddress: ${address}\n\nThis message checks whether the address can receive mail. No reply is needed.\n`,
  );
  await clickTestId("composer:send-button");
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const dialog = await page.$('[role="dialog"]');
  if (dialog) {
    await clickLabel(/send anyway|send without|continue|^send$/i);
  }
}

function invalidNotice(text, address, token) {
  const folded = text.toLowerCase();
  if (!folded.includes(address.toLowerCase()) && !folded.includes(token.toLowerCase())) {
    return false;
  }
  return ["5.1.1", "5.1.10", "user unknown", "does not exist", "undelivered", "delivery failed", "no such user", "recipient not found"].some((phrase) => folded.includes(phrase));
}

async function watchInbox(address, token, waitSeconds) {
  const deadline = Date.now() + Math.max(0, waitSeconds) * 1000;
  while (Date.now() <= deadline) {
    const text = await page.evaluate(() => document.body.innerText.slice(0, 12000));
    if (invalidNotice(text, address, token)) {
      return "reject";
    }
    if (Date.now() >= deadline) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return "ok";
}

async function removeToken(token) {
  if (!(await waitForInbox(15000))) {
    return 0;
  }
  const search = await page.$('[data-testid="searchbox-field"], input[placeholder*="Search" i]');
  if (!search) {
    return 0;
  }
  await search.click({ clickCount: 3 });
  await page.keyboard.press("Backspace");
  await search.type(token);
  await page.keyboard.press("Enter");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  let removed = 0;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const item = await page.$('[data-testid^="message-item"], [data-element-id]');
    if (!item) {
      break;
    }
    await item.click();
    const trashed = await clickLabel(/trash|delete/i);
    if (!trashed) {
      const button = await page.$('[data-testid="toolbar:movetotrash"]');
      if (!button) {
        break;
      }
      await button.click();
    }
    removed += 1;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return removed;
}

async function handle(request) {
  if (request.op === "status") {
    await openMail();
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const kind = kindOf(page.url());
    return { kind };
  }
  if (request.op === "check") {
    const signedIn = await waitForInbox(180000);
    if (!signedIn) {
      return { status: "signin" };
    }
    await sendDelivery(request.address, request.token);
    return { status: await watchInbox(request.address, request.token, Number(request.wait) || 30) };
  }
  if (request.op === "clear") {
    return { removed: await removeToken(request.token || "") };
  }
  if (request.op === "quit") {
    return { ok: true };
  }
  return { status: "unknown", error: "Unknown request." };
}

const server = net.createServer((socket) => {
  let buffer = "";
  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      enqueue(async () => {
        let response;
        try {
          response = await handle(JSON.parse(line));
        } catch (error) {
          response = { status: "unknown", error: String(error && error.message ? error.message : error).slice(0, 240) };
        }
        if (!socket.destroyed) {
          socket.write(`${JSON.stringify(response)}\n`);
        }
      });
      newline = buffer.indexOf("\n");
    }
  });
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  fs.writeFileSync(portFile, String(address.port));
});
