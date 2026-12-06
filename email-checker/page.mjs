// Opens the Clearout disposable checker page and reads the result.
// One Chrome window stays open. Each stdin line is {"email":"..."} and each
// stdout line is a JSON result. This does not call the Clearout API directly.

import readline from "node:readline";
import puppeteer from "puppeteer-core";

const PAGE_URL = "https://clearout.io/disposable-email-checker";
const chrome = process.env.CHROME_PATH || "";
if (!chrome) {
  console.error("Set CHROME_PATH to the Chrome executable.");
  process.exit(1);
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: process.env.EMAIL_CHECKER_HEADLESS !== "0",
  args: ["--disable-blink-features=AutomationControlled", "--no-sandbox"],
});
const page = await browser.newPage();
page.setDefaultTimeout(25000);
await page.goto(PAGE_URL, { waitUntil: "domcontentloaded" });
await page.waitForSelector("input.ev-input");

let limited = false;

async function checkOne(email) {
  if (limited) {
    return { email, status: "limit", detail: "Clearout's page reached its daily limit." };
  }
  const input = await page.$("input.ev-input");
  if (!input) {
    return { email, status: "error", detail: "The email field was not on the page." };
  }
  await input.click({ clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.keyboard.type(email, { delay: 8 });
  const enabled = await page.$eval("button.ev-button", (el) => !el.classList.contains("disabled"));
  if (!enabled) {
    return { email, status: "error", detail: "The Validate button stayed disabled." };
  }
  const previous = await page.$eval(".row-output", (el) => el.innerText);
  await page.click("button.ev-button");
  try {
    await page.waitForFunction(
      (prior) => {
        const out = document.querySelector(".row-output");
        return Boolean(out && out.innerText.trim() && out.innerText !== prior);
      },
      { timeout: 20000 },
      previous,
    );
  } catch {
    return { email, status: "error", detail: "The page did not show a result." };
  }
  const result = await page.evaluate((address) => {
    const out = document.querySelector(".row-output");
    const text = (out?.innerText || "").replace(/\s+/g, " ").trim();
    if (/reached the limit/i.test(text)) {
      return { email: address, status: "limit", detail: "Clearout's page reached its daily limit." };
    }
    const data = {};
    for (const row of out.querySelectorAll(".d-flex")) {
      const cells = [...row.querySelectorAll(".flex-item-equal-width")].map((el) => el.innerText.trim());
      if (cells.length >= 2) data[cells[0].toLowerCase()] = cells[1].toLowerCase();
    }
    const disposable = data.disposable;
    if (disposable === "yes" || disposable === "no") {
      return { email: address, status: "ok", disposable, detail: text.slice(0, 400) };
    }
    return { email: address, status: "error", detail: text.slice(0, 400) || "The page did not show a disposable result." };
  }, email);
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
