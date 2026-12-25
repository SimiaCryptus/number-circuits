import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoReplaceInput,
  goToTab,
  installDemoCursor,
  openSettings,
  runBrowserSearch,
  selectSettingsTab,
  setSettingsDock,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "The Browser tab computes the entire integer complexity landscape in a background Web Worker while keeping the interface responsive.",
  runSearch:
    "Let's set N to three hundred and press Run. As each cost level finishes, the table, scatter plot, and records card stream in live.",
  chartAndRecords:
    "On the right, every dot plots C of n between the theoretical lower bound three log base three of n and the upper bound three log base two of n. Below it, the Records card tracks the smallest and largest number at each cost.",
  inspectRow:
    "Clicking any row—like twenty-four—opens its detail panel with top-level operators, its cost spectrum, every minimal canonical tree, and a visual circuit diagram.",
  sortByReps:
    "We can sort the table by number of representations. Clicking the header twice puts the richest numbers at the top—like integers with dozens of distinct minimal circuits.",
  pageAndExport:
    "Use the pager buttons to browse further down the list, or click Export JSON and Export CSV to save the full table for offline analysis.",
  closing:
    "In our final episode, we switch to exhaustive tree mode, compare extra operations across the landscape, and customize the live CSS theme.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-landscape-browser",
    title: "Episode 3 — Exploring the Integer Landscape",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 3: Browser search, Cost vs. n chart, row details, and sorting", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Exploring the Integer Landscape",
    subtitle: "Stream minimal costs in a Web Worker, inspect bounds on the scatter plot, and sort circuits.",
    commands: ["Web Worker Search", "Cost vs. n Chart", "Records & Export"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);
  await goToTab(page, "browser", paced, 350);
  await expect(page.locator("#browser")).toHaveClass(/active/);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.runSearch, async () => {
    await openSettings(page, paced, 200);
    await demoReplaceInput(page, "#b-N", "300", paced, 220);
    await closeSettings(page, paced, 200);
    await runBrowserSearch(page, paced, 400);
    await expect(page.locator("#b-table tbody tr")).toHaveCount(50);
    await expect(page.locator("#b-records table tr").nth(2)).toBeVisible();
  });
  await demo.capture(page, "browser-landscape-300", "Browser search completed for N = 300 with Cost vs. n chart and records.");

  await narrator.say(page, NARRATION.chartAndRecords);

  await narrator.speakDuring(page, NARRATION.inspectRow, async () => {
    const row24 = page.locator('#b-table tbody tr[data-n="24"]');
    await row24.scrollIntoViewIfNeeded();
    await demoClick(page, row24, paced, 450);
    await expect(page.locator("#b-detail")).toContainText("n = 24");
    await expect(page.locator("#b-detail .tree")).toBeVisible();
  });
  await demo.capture(page, "row-detail-24", "Detail card for n = 24 showing minimal trees and circuit diagram.");

  await narrator.speakDuring(page, NARRATION.sortByReps, async () => {
    const repsHeader = page.locator('#b-table thead th[data-key="count"]');
    await demoClick(page, repsHeader, paced, 300);
    await demoClick(page, repsHeader, paced, 350);
    const topRow = page.locator("#b-table tbody tr").first();
    await demoClick(page, topRow, paced, 400);
    await expect(page.locator("#b-detail h3")).toBeVisible();
  });
  await demo.capture(page, "sorted-by-reps", "Table sorted descending by #reps with the top entry inspected.");

  await narrator.speakDuring(page, NARRATION.pageAndExport, async () => {
    await demoClick(page, page.locator("#b-next"), paced, 350);
    await expect(page.locator("#b-page")).toContainText("2 /");
    await setSettingsDock(page, true, paced, 220);
    await selectSettingsTab(page, "tab-tools", paced, 250);
    await expect(page.locator("#b-json")).toBeVisible();
    await expect(page.locator("#b-csv")).toBeVisible();
  });
  await demo.capture(page, "paged-table", "Second page of results with JSON and CSV export controls.");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
