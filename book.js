const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const config = require("./config.json");

const logDir = path.resolve("logs");
fs.mkdirSync(logDir, { recursive: true });
const logDate = new Date().toISOString().slice(0, 10);
const logPath = path.join(logDir, `${logDate}.log`);
const originalLog = console.log;
const originalError = console.error;

function writeLog(level, values) {
  const line = `[${new Date().toLocaleString()}] ${level} ${values.map(String).join(" ")}`;
  fs.appendFileSync(logPath, `${line}\n`);
  originalLog(line);
}

console.log = (...values) => writeLog("INFO", values);
console.error = (...values) => {
  const line = `[${new Date().toLocaleString()}] ERROR ${values.map(String).join(" ")}`;
  fs.appendFileSync(logPath, `${line}\n`);
  originalError(line);
};

function getLaunchOptions() {
  const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  if (fs.existsSync(edgePath)) {
    return { headless: false, executablePath: edgePath };
  }

  return { headless: false };
}

function parseLocalDateTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid openAt format: ${value}`);
  }

  const [, year, month, day, hour, minute, second] = match.map(Number);
  return new Date(year, month - 1, day, hour, minute, second);
}

function parseClockTime(value) {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) {
    throw new Error(`Invalid dailyTime format: ${value}`);
  }

  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: Number(match[3] || 0)
  };
}

function getNextOpenAt() {
  const openAtArg = process.argv.find((arg) => arg.startsWith("--open-at="));
  if (openAtArg) {
    return parseLocalDateTime(openAtArg.slice("--open-at=".length));
  }

  if (config.scheduleMode === "daily") {
    const { hour, minute, second } = parseClockTime(config.dailyTime || "12:00:00");
    const openAt = new Date();
    openAt.setHours(hour, minute, second, 0);

    if (openAt.getTime() <= Date.now()) {
      openAt.setDate(openAt.getDate() + 1);
    }

    return openAt;
  }

  return parseLocalDateTime(config.openAt);
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return {
    iso: `${year}-${month}-${day}`,
    slash: `${year}/${month}/${day}`,
    monthDay: `${month}-${day}`,
    shortMonthDay: `${Number(month)}-${Number(day)}`
  };
}

function getRule(openAt) {
  const weekday = openAt.getDay();
  if (config.fridayRule.weekdays.includes(weekday)) {
    return config.fridayRule;
  }

  return config.defaultRule;
}

function buildPlan(openAt) {
  const targetDate = new Date(openAt);
  targetDate.setDate(targetDate.getDate() + Number(config.targetOffsetDays || 7));
  const dateText = formatDate(targetDate);
  const rule = getRule(openAt);

  return {
    ruleName: rule.name,
    targetDate,
    dateCandidates: [dateText.iso, dateText.slash, dateText.monthDay, dateText.shortMonthDay],
    venueCandidates: rule.venueCandidates,
    timeCandidates: rule.timeCandidates,
    courtCandidates: rule.courtCandidates || []
  };
}

async function sleep(ms) {
  if (ms > 0) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}

async function clickText(page, text, timeout = 700) {
  const exact = page.getByText(text, { exact: true }).first();
  if (await exact.count()) {
    await exact.click({ timeout });
    return true;
  }

  const fuzzy = page.getByText(text).first();
  if (await fuzzy.count()) {
    await fuzzy.click({ timeout });
    return true;
  }

  return false;
}

async function clickFirstText(page, label, candidates, required = true) {
  for (const text of candidates) {
    if (await clickText(page, text)) {
      console.log(`Clicked ${label}: ${text}`);
      await page.waitForTimeout(120);
      return true;
    }
  }

  if (required) {
    console.log(`No ${label} matched. Tried: ${candidates.join(" | ")}`);
  }
  return !required;
}

async function openVenue(page, venue) {
  if (venue.url) {
    await page.goto(venue.url, { waitUntil: "domcontentloaded" });
    console.log(`Opened venue URL for ${venue.name}`);
    await page.waitForTimeout(250);
    return true;
  }

  return clickFirstText(page, "venue", [venue.name], false);
}

async function submitIfConfigured(page) {
  if (!config.autoSubmit) {
    console.log("Selection complete. autoSubmit=false, please review and submit manually.");
    return true;
  }

  for (const text of config.submitTextCandidates) {
    if (await clickText(page, text)) {
      console.log(`Clicked submit candidate: ${text}`);
      return true;
    }
  }

  console.log("No submit button candidate was found. Manual confirmation may be needed.");
  return true;
}

async function tryPlanOnVenue(page, plan, venue) {
  await openVenue(page, venue);

  const dateOk = await clickFirstText(page, "date", plan.dateCandidates, true);
  if (!dateOk) {
    return false;
  }

  const timeOk = await clickFirstText(page, "time", plan.timeCandidates, true);
  if (!timeOk) {
    return false;
  }

  const courtOk = await clickFirstText(page, "court", plan.courtCandidates, false);
  if (!courtOk) {
    return false;
  }

  return submitIfConfigured(page);
}

async function tryBooking(page, plan) {
  for (const venue of plan.venueCandidates) {
    console.log(`Trying venue: ${venue.name}`);
    const done = await tryPlanOnVenue(page, plan, venue);
    if (done) {
      return true;
    }
  }

  return false;
}

async function main() {
  const openAt = getNextOpenAt();
  const plan = buildPlan(openAt);
  const startAt = new Date(openAt.getTime() - Number(config.leadMs || 0));
  const waitMs = startAt.getTime() - Date.now();

  console.log(`Rule: ${plan.ruleName}`);
  console.log(`Target date: ${formatDate(plan.targetDate).iso}`);
  console.log(`Target time: ${plan.timeCandidates.join(" | ")}`);
  console.log(`Target court: ${plan.courtCandidates.length ? plan.courtCandidates.join(" | ") : "any"}`);

  if (process.argv.includes("--print-plan")) {
    return;
  }

  const profilePath = path.resolve(config.browserProfileDir);
  fs.mkdirSync(profilePath, { recursive: true });
  const context = await chromium.launchPersistentContext(profilePath, getLaunchOptions());
  const pages = context.pages();
  const page = pages[0] || await context.newPage();
  page.on("console", (message) => console.log(`PAGE ${message.type()}: ${message.text()}`));
  page.on("pageerror", (error) => console.error(`PAGE ERROR: ${error.message}`));

  await page.goto(config.fallbackVenueUrl, { waitUntil: "domcontentloaded" });
  console.log("Booking page opened early. If login expired, log in before 12:00.");

  if (waitMs > 0) {
    console.log(`Next booking opens at ${openAt.toLocaleString()}. Starting at ${startAt.toLocaleString()}...`);
    await sleep(waitMs);
  } else {
    console.log("Configured time has arrived. Starting now.");
  }

  console.log("Polling now.");

  for (let attempt = 1; attempt <= config.maxAttempts; attempt += 1) {
    console.log(`Attempt ${attempt}/${config.maxAttempts}`);

    try {
      const done = await tryBooking(page, plan);
      if (done) {
        console.log("Script stopped on the current page. Check for captcha, confirmation, or payment.");
        return;
      }
    } catch (error) {
      console.log(`Attempt failed: ${error.message}`);
    }

    await page.waitForTimeout(config.refreshIntervalMs);
    await page.reload({ waitUntil: "domcontentloaded" }).catch(async () => {
      await page.goto(config.fallbackVenueUrl, { waitUntil: "domcontentloaded" });
    });
  }

  console.log("Max attempts reached. Browser remains open for manual inspection.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
