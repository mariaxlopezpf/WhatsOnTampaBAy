// Checks the calendar page in a real browser.
//   node scripts/check-site.mjs            -> page loads with no errors (run on every push)
//   node scripts/check-site.mjs next-month -> also checks next month has enough events
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { appendFileSync } from "node:fs";

const MIN_EVENTS = Number(process.env.MIN_EVENTS || 30);
const mode = process.argv[2] || "basic";
const url = pathToFileURL(process.cwd() + "/index.html").href;
const now = new Date();
const next = new Date(now.getFullYear(), now.getMonth() + 1, 1, 10);
const prefix = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
const monthName = next.toLocaleDateString("en-US", { month: "long", year: "numeric" });

const browser = await chromium.launch();
const errors = [];
const results = {};
for (const [label, when] of [["today", now], ["first of next month", next]]) {
  const page = await browser.newPage();
  page.on("pageerror", e => errors.push(`${label}: ${e.message}`));
  await page.clock.install({ time: when });
  await page.goto(url);
  await page.waitForTimeout(800);
  results[label] = await page.evaluate((prefix) => ({
    month: document.getElementById("monthLabel")?.textContent,
    count: document.getElementById("count")?.textContent,
    nextMonthEvents: EVENTS.filter(e => (e.s || "").startsWith(prefix) || ((e.s || "") < prefix && (e.e || "") >= prefix)).length,
  }), prefix);
  await page.close();
}
await browser.close();

console.log(JSON.stringify(results, null, 2));
const n = results["today"].nextMonthEvents;
const out = process.env.GITHUB_OUTPUT;
if (out) appendFileSync(out, `next_month=${monthName}\nnext_count=${n}\nlow=${n < MIN_EVENTS}\n`);
if (errors.length) { console.error("Page errors:\n" + errors.join("\n")); process.exit(1); }
if (results["first of next month"].month !== monthName) { console.error(`On the 1st the calendar shows "${results["first of next month"].month}", expected "${monthName}"`); process.exit(1); }
if (mode === "next-month") console.log(`${monthName}: ${n} dated events (minimum ${MIN_EVENTS}).`);
