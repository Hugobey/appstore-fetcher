// Opens the Clearout disposable checker page and reads the result.
// One Chrome window stays open. Each stdin line is {"email":"..."} and each
// stdout line is a JSON result. This does not call the Clearout API itself.

import readline from "node:readline";
import puppeteer from "puppeteer-core";

const PAGE_URL = "https://clearout.io/disposable-email-checker";
const chrome = process.env.CHROME_PATH || "";
if (!chrome) {
  console.error("Set CHROME_PATH to the Chrome executable.");
  process.exit(1);
}

function status(message) {
  console.error(`STATUS ${message}`);
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: process.env.EMAIL_CHECKER_HEADLESS !== "0",
  defaultViewport: { width: 1280, height: 800 },
  args: ["--disable-blink-features=AutomationControlled", "--no-sandbox", "--window-size=1280,800"],
});
const page = await browser.newPage();
page.setDefaultTimeout(30000);
status("Opening Clearout's disposable checker.");
await page.goto(PAGE_URL, { waitUntil: "domcontentloaded" });
await page.waitForSelector("input.ev-input");

let limited = false;

function limitResult(email) {
  return { email, status: "limit", detail: "Clearout's page reached its daily limit." };
}

function readPayload(email, payload) {
  if (!payload || typeof payload !== "object") return null;
  const error = payload.error || {};
  const code = Number(error.code);
  const message = String(payload.message || error.message || "").replace(/\s+/g, " ").trim();
  if (payload.status === "failed" && (code === 1030 || /reached your daily verify limit/i.test(message))) {
    return limitResult(email);
  }
  const disposable = String(payload.data?.disposable || "").toLowerCase();
  if (payload.status === "success" && (disposable === "yes" || disposable === "no")) {
    const says = disposable === "yes" ? "is disposable" : "is not disposable";
    return {
      email,
      status: "ok",
      disposable,
      detail: `Clearout's disposable email checker says this address ${says}.`,
    };
  }
  if (message) return { email, status: "error", detail: message };
  return null;
}

async function readDom(email) {
  return page.evaluate((address) => {
    const out = document.querySelector(".row-output");
    const text = (out?.innerText || "").replace(/\s+/g, " ").trim();
    if (/reached the limit/i.test(text)) {
      return { email: address, status: "limit", detail: "Clearout's page reached its daily limit." };
    }
    const data = {};
    for (const row of out?.querySelectorAll(".d-flex") || []) {
      const cells = [...row.querySelectorAll(":scope > .flex-item-equal-width")].map((el) => el.innerText.trim());
      if (cells.length >= 2) data[cells[0].toLowerCase()] = cells[1].toLowerCase();
    }
    const disposable = data.disposable;
    if (disposable === "yes" || disposable === "no") {
      const says = disposable === "yes" ? "is disposable" : "is not disposable";
      return {
        email: address,
        status: "ok",
        disposable,
        detail: `Clearout's disposable email checker says this address ${says}.`,
      };
    }
    return { email: address, status: "error", detail: text.slice(0, 400) || "The page did not show a disposable result." };
  }, email);
}

async function waitUntilReady() {
  status("Waiting until the page can check an address.");
  await page.waitForFunction(() => {
    const input = document.querySelector("input.ev-input[placeholder='test@example.com']");
    const captcha = window.grecaptcha;
    return Boolean(input && captcha && (typeof captcha.execute === "function" || typeof captcha.ready === "function"));
  }, { timeout: 30000 });
  await page.evaluate(() => new Promise((resolve) => {
    const captcha = window.grecaptcha;
    if (captcha && typeof captcha.ready === "function") captcha.ready(() => resolve());
    else resolve();
  }));
  // The page stores the ready captcha client on the next render.
  await new Promise((resolve) => setTimeout(resolve, 400));
}

async function typeEmail(email) {
  const input = await page.$("input.ev-input[placeholder='test@example.com']");
  if (!input) return "The email field was not on the page.";
  await input.click({ clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.keyboard.type(email, { delay: 12 });
  let value = await page.$eval("input.ev-input[placeholder='test@example.com']", (el) => el.value.trim());
  if (value !== email) {
    await page.$eval("input.ev-input[placeholder='test@example.com']", (el, address) => {
      el.focus();
      el.value = address;
      el.dispatchEvent(new KeyboardEvent("keyup", { key: "a", bubbles: true }));
    }, email);
  }
  const enabled = await page.evaluate(() => {
    const field = document.querySelector("input.ev-input[placeholder='test@example.com']");
    const button = field?.closest(".ev-input-container")?.querySelector("button.ev-button");
    return Boolean(button && !button.classList.contains("disabled"));
  });
  if (!enabled) return "The Validate button stayed disabled.";
  return "";
}

async function submit(email) {
  const problem = await typeEmail(email);
  if (problem) return { email, status: "error", detail: problem };
  const previous = await page.$eval(".row-output", (el) => el.innerText);
  let payload = null;
  const onResponse = async (response) => {
    try {
      if (!response.url().includes("api.clearout.io/public/verify")) return;
      if (response.request().method() !== "POST") return;
      payload = await response.json();
    } catch {
      // The painted result is still readable.
    }
  };
  page.on("response", onResponse);
  const button = await page.evaluateHandle(() => {
    const field = document.querySelector("input.ev-input[placeholder='test@example.com']");
    return field?.closest(".ev-input-container")?.querySelector("button.ev-button") || null;
  });
  status("Reading the disposable result on the page.");
  await button.click();
  await button.dispose();
  try {
    await page.waitForFunction(
      (prior) => {
        const out = document.querySelector(".row-output");
        return Boolean(out && out.innerText.trim() && out.innerText !== prior);
      },
      { timeout: 25000 },
      previous,
    );
  } catch {
    // A response body can arrive without a painted result.
  }
  page.off("response", onResponse);
  await new Promise((resolve) => setTimeout(resolve, 300));
  return readPayload(email, payload) || await readDom(email);
}

function badInput(result) {
  return result?.status === "error" && /invalid input/i.test(result.detail || "");
}

async function checkOne(email) {
  if (limited) return limitResult(email);
  await waitUntilReady();
  status("Typing the address into Clearout's disposable checker.");
  let result = await submit(email);
  if (badInput(result) && !limited) {
    status("The page rejected that attempt. Trying once more.");
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitUntilReady();
    result = await submit(email);
  }
  if (result.status === "limit") limited = true;
  return result;
}

const lines = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of lines) {
  if (!line.trim()) continue;
  let result;
  try {
    const payload = JSON.parse(line);
    result = await checkOne(String(payload.email || "").trim());
  } catch (error) {
    result = { status: "error", detail: error instanceof Error ? error.message : String(error) };
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

await browser.close();
