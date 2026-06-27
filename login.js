const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const readline = require("readline/promises");

const config = require("./config.json");

function getLaunchOptions() {
  const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  if (fs.existsSync(edgePath)) {
    return { headless: false, executablePath: edgePath };
  }

  return { headless: false };
}

async function main() {
  const profilePath = path.resolve(config.browserProfileDir);
  fs.mkdirSync(profilePath, { recursive: true });

  const context = await chromium.launchPersistentContext(profilePath, getLaunchOptions());
  const pages = context.pages();
  const page = pages[0] || await context.newPage();

  await page.goto(config.fallbackVenueUrl, { waitUntil: "domcontentloaded" });
  console.log("Browser opened. Please log in manually.");
  console.log("After you can see the booking page, return here and press Enter.");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  await rl.question("");
  rl.close();

  console.log(`Persistent browser profile saved: ${profilePath}`);
  await context.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
