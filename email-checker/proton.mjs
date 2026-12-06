import fs from "node:fs";
import net from "node:net";
import path from "node:path";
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
  const url = await currentUrl();
  if (!url.includes("mail.proton.me") && !url.includes("account.proton.me")) {
    await page.goto("https://mail.proton.me/u/0/inbox", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  }
}

async function currentUrl() {
  try {
    return page.url();
  } catch {
    return "";
  }
}

async function inboxReady() {
  const url = await currentUrl();
  if (kindOf(url) !== "inbox") {
    return false;
  }
  try {
    return Boolean(await page.$('[data-testid="sidebar:compose"]'));
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForInbox(ms) {
  await openMail();
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await inboxReady()) {
      return true;
    }
    await sleep(1000);
  }
  return false;
}

function accountCredentials() {
  const file = path.resolve(sessionDir, "..", "..", "credentials", "proton-bridge.json");
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const user = String(data.user || "").trim();
    const password = String(data.password || "");
    if (!user || !password || password === "bridge-password") {
      return null;
    }
    return { user, password };
  } catch {
    return null;
  }
}

async function pageFacts() {
  return page.evaluate(() => {
    const visible = (element) => {
      if (!element) {
        return false;
      }
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0;
    };
    const username = document.querySelector("#username, input[name='username'], input[autocomplete='username']");
    const password = document.querySelector("#password, input[type='password']");
    const totp = document.querySelector("#totp, input[name='totp'], input[autocomplete='one-time-code']");
    return {
      username: visible(username),
      usernameFilled: Boolean(username && username.value),
      password: visible(password),
      passwordFilled: Boolean(password && password.value),
      totp: visible(totp),
      text: (document.body && document.body.innerText ? document.body.innerText : "").slice(0, 1500),
    };
  });
}

function loginStep(facts) {
  const folded = String(facts.text || "").toLowerCase();
  if (facts.totp || /verification code|authenticator app|two-factor|2fa/.test(folded)) {
    return "challenge";
  }
  if (/captcha|i'm not a robot|select all/.test(folded)) {
    return "challenge";
  }
  if (/incorrect password|wrong password|invalid password|password is incorrect/.test(folded)) {
    return "rejected";
  }
  return "";
}

async function typeInto(selector, value) {
  const handle = await page.waitForSelector(selector, { timeout: 8000 });
  await handle.click({ clickCount: 3 });
  await page.keyboard.press("Backspace");
  await handle.type(value, { delay: 12 });
}

async function submitForm() {
  const clicked = await page.evaluate(() => {
    const button = document.querySelector("form button[type='submit'], button[type='submit']");
    if (!button) {
      return false;
    }
    button.click();
    return true;
  });
  if (!clicked) {
    await page.keyboard.press("Enter");
  }
}

async function keepSignedIn() {
  await page.evaluate(() => {
    const box = document.querySelector("#staySignedIn, input[name='staySignedIn'], input[name='persistent']");
    if (box && !box.checked) {
      box.click();
    }
  });
}

async function signIn() {
  const creds = accountCredentials();
  await openMail();
  const deadline = Date.now() + 40000;
  let typedPassword = false;
  while (Date.now() < deadline) {
    if (await inboxReady()) {
      await dismissPrompts();
      return "inbox";
    }
    let facts;
    try {
      facts = await Promise.race([
        pageFacts(),
        sleep(5000).then(() => null),
      ]);
    } catch {
      facts = null;
    }
    if (!facts) {
      await sleep(500);
      continue;
    }
    const step = loginStep(facts);
    if (step) {
      return step;
    }
    if (!creds) {
      return "login";
    }
    try {
      if (facts.username && facts.password) {
        if (!facts.usernameFilled) {
          await typeInto("#username, input[name='username'], input[autocomplete='username']", creds.user);
        }
        if (!typedPassword) {
          await keepSignedIn();
          if (!facts.passwordFilled) {
            await typeInto("#password, input[type='password']", creds.password);
          }
          typedPassword = true;
        }
        await submitForm();
        await sleep(1500);
        continue;
      }
      if (facts.username && !facts.usernameFilled) {
        await typeInto("#username, input[name='username'], input[autocomplete='username']", creds.user);
        await submitForm();
        await sleep(1000);
        continue;
      }
      if (facts.password && !typedPassword) {
        await keepSignedIn();
        if (!facts.passwordFilled) {
          await typeInto("#password, input[type='password']", creds.password);
        }
        typedPassword = true;
        await submitForm();
        await sleep(1500);
        continue;
      }
    } catch {
      await sleep(700);
      continue;
    }
    await sleep(700);
  }
  if (await inboxReady()) {
    await dismissPrompts();
    return "inbox";
  }
  const facts = await pageFacts().catch(() => null);
  return (facts && loginStep(facts)) || "login";
}

async function clickTestId(id) {
  const handle = await page.waitForSelector(`[data-testid="${id}"]`, { timeout: 15000 });
  await handle.click();
}

async function clickLabel(pattern) {
  const clicked = await page.evaluate((source) => {
    const pattern = new RegExp(source, "i");
    const nodes = [...document.querySelectorAll("button, a")];
    for (const node of nodes) {
      const label = (node.innerText || node.getAttribute("aria-label") || "").trim();
      if (pattern.test(label)) {
        node.click();
        return true;
      }
    }
    return false;
  }, pattern.source);
  return clicked;
}

async function dismissPrompts() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const clicked = await clickLabel(/peut-être plus tard|maybe later|not now|fermer cette bannière|close this banner|no thanks/i).catch(() => false);
    if (!clicked) {
      return;
    }
    await sleep(400);
  }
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
  await dismissPrompts();
  const opened = await page.evaluate(() => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const candidates = [...document.querySelectorAll('[data-testid="sidebar:compose"], [data-testid*="compose"]')];
    const button = candidates.find(visible) || [...document.querySelectorAll("button")].find((element) => /nouveau message|new message/i.test(element.innerText || ""));
    if (!button) {
      return false;
    }
    button.click();
    return true;
  });
  if (!opened) {
    await clickTestId("sidebar:compose");
  }
  const to = await page.waitForSelector(
    '[data-testid="composer:to-input"], [data-testid="composer:to"] input, input[placeholder*="To" i], input[placeholder*="Destinataire" i]',
    { timeout: 15000 },
  );
  await to.click();
  await to.type(address, { delay: 8 });
  await page.keyboard.press("Enter");
  const subject = await page.waitForSelector(
    '[data-testid="composer:subject"], input[placeholder*="Subject" i], input[placeholder*="Sujet" i]',
    { timeout: 10000 },
  );
  await subject.click();
  await subject.type("Delivery check");
  await typeBody(
    `Delivery check ${token}\nAddress: ${address}\n\nThis message checks whether the address can receive mail. No reply is needed.\n`,
  );
  await clickTestId("composer:send-button");
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const dialog = await page.$('[role="dialog"]');
  if (dialog) {
    await clickLabel(/send anyway|send without|continue|^send$|envoyer quand même|envoyer sans|continuer|^envoyer$/i);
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
    const trashed = await clickLabel(/trash|delete|corbeille|supprimer/i);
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
  if (request.op === "login") {
    try {
      return { step: await signIn() };
    } catch {
      return { step: "login" };
    }
  }
  if (request.op === "check") {
    await openMail();
    let signedIn = await inboxReady();
    if (!signedIn) {
      const step = await signIn();
      if (step === "rejected" || step === "challenge") {
        return { status: "signin", step };
      }
      signedIn = step === "inbox" || (await inboxReady());
    }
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
