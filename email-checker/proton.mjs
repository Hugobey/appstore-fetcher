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
  const handle = await page.waitForSelector(selector, { visible: true, timeout: 10000 });
  await handle.click({ clickCount: 3 });
  await page.keyboard.press("Backspace");
  await handle.type(value, { delay: 8 });
  return handle;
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

const TO_FIELD = '[data-testid="composer:to"]';
const SUBJECT_FIELD = '[data-testid="composer:subject"]';
const SEND_BUTTON = '[data-testid="composer:send-button"]';

async function useWideWindow() {
  try {
    const session = await page.createCDPSession();
    const { windowId } = await session.send("Browser.getWindowForTarget");
    await session.send("Browser.setWindowBounds", {
      windowId,
      bounds: { width: 1440, height: 960, windowState: "normal" },
    });
  } catch {
    // The window size is a layout hint. The composer still works in a smaller window.
  }
  await page.setViewport({ width: 1440, height: 960 }).catch(() => {});
}

async function openComposer() {
  await useWideWindow();
  await dismissPrompts();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const button = await page.waitForSelector('[data-testid="sidebar:compose"]', { timeout: 15000 });
    await button.click();
    try {
      await page.waitForSelector(SUBJECT_FIELD, { timeout: 5000 });
      return;
    } catch {
      await sleep(400);
    }
  }
  throw new Error("Composer did not open.");
}

async function lastHandle(selector) {
  const handles = await page.$$(selector);
  if (!handles.length) {
    throw new Error("The composer field was not found.");
  }
  return handles[handles.length - 1];
}

async function typeBody(text) {
  const frames = await page.$$('iframe[data-testid="rooster-iframe"]');
  const iframe = frames[frames.length - 1];
  if (!iframe) {
    throw new Error("The message body was not on the composer.");
  }
  const frame = await iframe.contentFrame();
  if (!frame) {
    throw new Error("The message body was not on the composer.");
  }
  const editable = await frame.waitForSelector('[contenteditable="true"]', { timeout: 8000 });
  await editable.click();
  await page.keyboard.down("Meta");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.up("Meta");
  await editable.type(text, { delay: 4 });
}

async function sendDelivery(address, token) {
  await openComposer();
  const toRow = await lastHandle('[data-testid="composer:to-field"]');
  await toRow.click();
  const to = await lastHandle(TO_FIELD);
  await to.click();
  await to.type(address, { delay: 8 });
  await page.keyboard.press("Enter");
  await sleep(300);
  const subject = await lastHandle(SUBJECT_FIELD);
  await subject.click({ clickCount: 3 });
  await subject.type("Delivery check", { delay: 8 });
  await typeBody(
    `Delivery check ${token}\nAddress: ${address}\n\nThis message checks whether the address can receive mail. No reply is needed.\n`,
  );
  const sent = await lastHandle(SEND_BUTTON);
  await sent.click();
  await sleep(800);
  const dialog = await page.$('[role="dialog"]');
  if (dialog) {
    await clickLabel(/send anyway|send without|continue|^send$|envoyer quand même|envoyer sans|continuer|^envoyer$/i);
  }
}

function failureText(text) {
  const folded = (text || "").toLowerCase();
  return [
    "5.1.1",
    "5.1.10",
    "user unknown",
    "does not exist",
    "doesn't exist",
    "doesn’t exist",
    "n'existe pas",
    "n’existe pas",
    "undelivered",
    "wasn't delivered",
    "was not delivered",
    "couldn't be found",
    "could not be found",
    "delivery failed",
    "no such user",
    "recipient not found",
    "adresse introuvable",
    "destinataire introuvable",
    "utilisateur inconnu",
    "échec de",
    "echec de",
    "non remis",
    "n'a pas pu être",
    "n’a pas pu être",
    "n'a pas été remis",
    "n’a pas été remis",
  ].some((phrase) => folded.includes(phrase));
}

function mailboxRoot() {
  const match = page.url().match(/^(https:\/\/mail\.proton\.me\/u\/\d+)/);
  return match ? match[1] : "https://mail.proton.me/u/0";
}

function outgoingRow(text) {
  return /\benvoyés\b|\bbrouillons\b|\bsent\b|\bdrafts?\b/i.test(text || "");
}

function replyRow(text, address, token) {
  const folded = (text || "").toLowerCase();
  if (outgoingRow(folded) && !failureText(folded)) {
    return false;
  }
  return folded.includes(token.toLowerCase())
    || folded.includes(address.toLowerCase())
    || failureText(folded)
    || /mailer-daemon|delivery status/.test(folded);
}

function bodyRejects(text, address, token) {
  if (!failureText(text)) {
    return false;
  }
  const folded = text.toLowerCase();
  return folded.includes(address.toLowerCase()) || folded.includes(token.toLowerCase()) || folded.includes("delivery check");
}

async function composerRejection(address) {
  const text = await page.evaluate(() => {
    const composers = [...document.querySelectorAll(".composer-blur-container")];
    const root = composers[composers.length - 1] || [...document.querySelectorAll("[data-testid='composer:address']")].pop();
    if (!root) {
      return "";
    }
    const typed = [...root.querySelectorAll("input, textarea")].map((field) => field.value || "").join(" ");
    return `${root.innerText || ""}\n${typed}`;
  }).catch(() => "");
  if (!text.toLowerCase().includes(address.toLowerCase())) {
    return false;
  }
  return /cette adresse n['’]existe pas|this address (does not|doesn't|doesn’t) exist|address does not exist|adresse introuvable|recipient not found|user unknown|no such user/i.test(text);
}

async function messageItems() {
  return page.evaluate(() => {
    const seen = new Set();
    const items = [];
    for (const element of document.querySelectorAll("[data-shortcut-target='item-container']")) {
      const id = element.getAttribute("data-element-id") || "";
      if (!id || seen.has(id)) {
        continue;
      }
      seen.add(id);
      items.push({ id, text: (element.innerText || "").replace(/\s+/g, " ").toLowerCase() });
    }
    return items;
  });
}

async function readOpenedMessage() {
  await page.waitForSelector("iframe[data-testid='content-iframe']", { timeout: 8000 }).catch(() => {});
  const header = await page.evaluate(() => [...document.querySelectorAll("[data-testid^='message-view-']")]
    .map((view) => view.innerText || "")
    .join("\n")
    .slice(0, 4000)).catch(() => "");
  const bodies = [];
  for (const frame of page.frames()) {
    if (/rooster|ai-assistant|storage\.html/i.test(frame.url())) {
      continue;
    }
    const text = await frame.evaluate(() => {
      if (document.querySelector("[data-testid='sidebar:compose'], [contenteditable='true']")) {
        return "";
      }
      return document.body && document.body.innerText ? document.body.innerText.slice(0, 12000) : "";
    }).catch(() => "");
    if (text.trim()) {
      bodies.push(text);
    }
  }
  return `${header}\n${bodies.join("\n")}`;
}

async function openItem(id) {
  const opened = await page.evaluate((itemId) => {
    const element = [...document.querySelectorAll("[data-shortcut-target='item-container']")].find((item) => item.getAttribute("data-element-id") === itemId);
    if (!element) {
      return false;
    }
    element.click();
    return true;
  }, id);
  if (!opened) {
    return "";
  }
  await sleep(800);
  await page.evaluate(() => {
    for (const header of document.querySelectorAll("[data-testid^='message-header-collapsed']")) {
      header.click();
    }
  }).catch(() => {});
  return readOpenedMessage();
}

async function messageHasToken(token) {
  const needle = token.toLowerCase();
  for (const frame of page.frames()) {
    const text = await frame.evaluate(() => (document.body && document.body.innerText) || "").catch(() => "");
    if (text.toLowerCase().includes(needle)) {
      return true;
    }
  }
  return false;
}

async function refusalInNewDraft(address, token, knownDrafts) {
  const root = mailboxRoot();
  await page.goto(`${root}/all-drafts`, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
  await sleep(800);
  const items = await messageItems().catch(() => []);
  for (const item of items) {
    if (knownDrafts.has(item.id) || !item.text.includes("delivery check")) {
      continue;
    }
    const opened = await page.evaluate((itemId) => {
      const element = [...document.querySelectorAll("[data-shortcut-target='item-container']")].find((row) => row.getAttribute("data-element-id") === itemId);
      if (!element) {
        return false;
      }
      element.click();
      return true;
    }, item.id);
    if (!opened) {
      continue;
    }
    await sleep(900);
    if (await messageHasToken(token) && await composerRejection(address)) {
      return true;
    }
  }
  return false;
}

async function watchInbox(address, token, waitSeconds, knownDrafts) {
  const root = mailboxRoot();
  const deadline = Date.now() + Math.max(5, waitSeconds) * 1000;
  const composerDeadline = Date.now() + 8000;
  while (Date.now() <= composerDeadline) {
    if (await composerRejection(address)) {
      return "reject";
    }
    const open = await page.$('[data-testid="composer:subject"]');
    if (!open) {
      break;
    }
    await sleep(400);
  }
  if (await composerRejection(address)) {
    return "reject";
  }
  if (await refusalInNewDraft(address, token, knownDrafts || new Set())) {
    return "reject";
  }
  const seen = new Set();
  let folderIndex = 0;
  const folders = ["inbox", "spam", "almost-all-mail"];
  while (Date.now() <= deadline) {
    const folder = folders[folderIndex % folders.length];
    folderIndex += 1;
    if (!page.url().includes(`/${folder}`)) {
      await page.goto(`${root}/${folder}`, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
      await sleep(700);
    }
    const items = await messageItems().catch(() => []);
    for (const item of items) {
      if (seen.has(item.id) || !replyRow(item.text, address, token)) {
        continue;
      }
      const body = await openItem(item.id);
      seen.add(item.id);
      if (bodyRejects(body, address, token)) {
        return "reject";
      }
    }
    if (Date.now() >= deadline) {
      break;
    }
    await sleep(2000);
  }
  return "ok";
}

async function removeToken(token) {
  if (!(await waitForInbox(15000))) {
    return 0;
  }
  const search = await page.$('[data-testid="search-keyword"], [data-testid="searchbox-field"], input[placeholder*="Rechercher" i], input[placeholder*="Search" i]');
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
    const root = mailboxRoot();
    await page.goto(`${root}/all-drafts`, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
    await sleep(500);
    const knownDrafts = new Set((await messageItems().catch(() => [])).map((item) => item.id));
    await sendDelivery(request.address, request.token);
    return { status: await watchInbox(request.address, request.token, Number(request.wait) || 30, knownDrafts) };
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
