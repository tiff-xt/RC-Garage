// Accessibility scan of the built app, run with `pnpm a11y` after a build.
//
// It starts the production server on its own port, opens every page at a
// phone and a desktop size in the light and dark themes, opens the main
// dialogs, and runs axe-core on each. It also fails on any page that scrolls
// sideways. No account or outside service is needed: the app runs in guest
// mode, with a rig added from a known model for content.
//
// Set CHROME_PATH to use an installed Chrome. Otherwise install Playwright's
// own once: pnpm --filter @rc-fleets/web exec playwright install chromium

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const PORT = Number(process.env.A11Y_PORT ?? 3210);
const BASE = `http://localhost:${String(PORT)}`;
const axeSource = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"];

const views = [
  { name: "phone, light", width: 390, height: 844, scheme: "light" },
  { name: "phone, dark", width: 390, height: 844, scheme: "dark" },
  { name: "desktop, light", width: 1280, height: 800, scheme: "light" },
  { name: "desktop, dark", width: 1280, height: 800, scheme: "dark" },
];

const problems = [];
let scans = 0;

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/login`);
      if (response.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The app did not start. Run `pnpm build` first.");
}

async function scan(page, label) {
  scans += 1;
  await page.evaluate(axeSource);
  const result = await page.evaluate(
    (tags) => globalThis.axe.run(document, { runOnly: tags }),
    TAGS,
  );
  for (const violation of result.violations) {
    problems.push(
      `${label}: ${violation.id} (${violation.help})\n    ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join("\n    ")}`,
    );
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > globalThis.innerWidth,
  );
  if (sideways) problems.push(`${label}: the page scrolls sideways`);
}

/** Opens a dialog with a button, scans it, and closes it again. */
async function scanDialog(page, label, open) {
  await open();
  await page.getByRole("dialog").first().waitFor();
  await page.waitForTimeout(300);
  await scan(page, label);
  await page.keyboard.press("Escape");
}

async function run(browser, view) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    colorScheme: view.scheme,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const at = (what) => `${what} (${view.name})`;

  // An empty garage first, then a rig added from a known model, so the
  // pages have content: stock parts, a reminder and a run.
  await page.goto(`${BASE}/garage`);
  const addFirst = page
    .getByRole("main")
    .getByRole("button", { name: "Add a rig", exact: true })
    .first();
  await addFirst.waitFor();
  await scan(page, at("empty garage"));
  await addFirst.click();
  const adding = page.getByRole("dialog").first();
  const finder = adding.getByRole("combobox", {
    name: "Find your model (optional)",
  });
  await finder.fill("Traxxas Slash 4X4 VXL");
  await finder.press("ArrowDown");
  await finder.press("Enter");
  await adding.getByText("Stock parts to add with it").waitFor();
  await page.waitForTimeout(300);
  await scan(page, at("add rig with stock parts"));
  await adding.getByRole("button", { name: "Add rig" }).click();
  await page.waitForURL(/\/garage\/[^/]+$/);
  const rig = new URL(page.url()).pathname;
  await page
    .getByRole("button", { name: /^Add reminder: Change diff oil/ })
    .click();
  await page.getByText("Reminder added: Change diff oil.").waitFor();

  // A second rig, so the garage shows the back-up nudge to a guest.
  await page.goto(`${BASE}/garage/new`);
  await page.getByLabel("Name", { exact: true }).fill("Second rig");
  await page.getByRole("button", { name: "Add rig" }).click();
  await page.waitForURL(/\/garage\/[^/]+$/);

  const routes = [
    ["/", "landing"],
    ["/garage", "garage"],
    [rig, "rig"],
    ["/garage/new", "new rig"],
    ["/garage/import", "import rigs"],
    ["/gear", "gear"],
    ["/history", "history"],
    ["/chat", "chat"],
    ["/settings", "settings"],
    ["/login", "log in"],
    ["/signup", "sign up"],
    ["/privacy", "privacy"],
    ["/terms", "terms"],
    ["/no-such-page", "not found"],
  ];
  for (const [path, name] of routes) {
    await page.goto(BASE + path);
    await page.waitForTimeout(400);
    await scan(page, at(name));
  }

  await page.goto(`${BASE}/garage`);
  await scanDialog(page, at("add rig dialog"), () =>
    page.getByRole("button", { name: "Add rig" }).first().click(),
  );
  await scanDialog(page, at("run from the garage dialog"), () =>
    page
      .getByRole("button", { name: /^Log a run on / })
      .first()
      .click(),
  );
  await page.goto(BASE + rig);
  await scanDialog(page, at("log a run dialog"), () =>
    page
      .getByRole("button", { name: "Log a run", exact: true })
      .first()
      .click(),
  );
  await scanDialog(page, at("edit rig dialog"), () =>
    page.getByRole("button", { name: "Edit", exact: true }).click(),
  );
  await page.goto(`${BASE}/gear`);
  await scanDialog(page, at("add battery dialog"), () =>
    page.getByRole("button", { name: "Add a battery" }).first().click(),
  );
  await page.getByRole("tab", { name: /Parts bin/ }).click();
  await scan(page, at("parts bin"));
  await scanDialog(page, at("add spare dialog"), () =>
    page.getByRole("button", { name: "Add a spare" }).first().click(),
  );

  await context.close();
}

const server = spawn("pnpm", ["exec", "next", "start", "-p", String(PORT)], {
  stdio: "ignore",
  detached: true,
});
let failed = false;
try {
  await waitForServer();
  const browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] }
      : {},
  );
  for (const view of views) await run(browser, view);
  await browser.close();
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  // The whole group, so the server pnpm started goes with it.
  try {
    process.kill(-server.pid);
  } catch {
    server.kill();
  }
}

if (problems.length > 0) {
  console.error(`\n${String(problems.length)} accessibility problems:\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
if (failed) process.exit(1);
console.log(`Accessibility: ${String(scans)} scans, no problems.`);
