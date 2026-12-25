import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoReplaceInput,
  demoSelect,
  demoSetCheckbox,
  demoSweepSlider,
  ensureControlVisible,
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
    "Beyond minimal costs, the Browser supports exhaustive tree enumeration, alternative operation sets, and live CSS custom-property theming.",
  treeMode:
    "Let's switch Mode to tree, uncheck minimal only, and search up to N equals thirty with cost cap K equals seven.",
  costSpectrum:
    "Clicking twelve now reveals its full cost spectrum across both minimal and non-minimal costs, showing how rapidly the number of distinct circuits grows.",
  extraOpsLandscape:
    "Now let's return to minimal value mode, enable both exponentiation and factorial, and search up to two hundred. Notice how the scatter plot plunges far below the classic three log base three curve.",
  hueSweep:
    "Finally, every visual element on the page—including the live canvas chart—is driven by a single CSS custom property, dash-dash hue. Sweeping the theme slider recolors the entire app in real time.",
  closing:
    "That wraps up our tour of Number Circuits. Explore the source, try your own expressions, and discover how simple rules create rich arithmetic structure.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-advanced-search-and-theming",
    title: "Episode 4 — Exhaustive Search, Extra Ops & Live Theming",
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

test("Episode 4: Exhaustive tree mode, extra-op landscape, and live CSS hue theming", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Exhaustive Search, Extra Ops & Live Theming",
    subtitle: "Inspect non-minimal cost spectra, compare extra operations, and sweep the OKLCH hue slider.",
    commands: ["Tree Mode", "Cost Spectrum", "OKLCH --hue Slider"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);
  await goToTab(page, "browser", paced, 300);
  await expect(page.locator("#browser")).toHaveClass(/active/);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.treeMode, async () => {
    await openSettings(page, paced, 200);
    await demoReplaceInput(page, "#b-N", "30", paced, 180);
    await demoReplaceInput(page, "#b-K", "7", paced, 180);
    await ensureControlVisible(page, "#b-mode", paced);
    await demoSelect(page, page.locator("#b-mode"), "tree", paced, 220);
    await demoSetCheckbox(page, "#b-minimal", false, paced, 220);
    await closeSettings(page, paced, 200);
    await runBrowserSearch(page, paced, 350);
    await expect(page.locator("#b-table tbody tr").first()).toBeVisible();
  });

  await narrator.speakDuring(page, NARRATION.costSpectrum, async () => {
    const row12 = page.locator('#b-table tbody tr[data-n="12"]');
    await row12.scrollIntoViewIfNeeded();
    await demoClick(page, row12, paced, 400);
    await expect(page.locator("#b-detail")).toContainText("Cost spectrum:");
  });
  await demo.capture(page, "tree-mode-spectrum", "Exhaustive tree mode (N=30, K=7) with non-minimal cost spectrum for n = 12.");

  await narrator.speakDuring(page, NARRATION.extraOpsLandscape, async () => {
    await openSettings(page, paced, 200);
    await demoSetCheckbox(page, "#op-pow", true, paced, 180);
    await demoSetCheckbox(page, "#op-fact", true, paced, 180);
    await ensureControlVisible(page, "#b-mode", paced);
    await demoSelect(page, page.locator("#b-mode"), "value", paced, 180);
    await demoSetCheckbox(page, "#b-minimal", true, paced, 180);
    await demoReplaceInput(page, "#b-N", "200", paced, 180);
    await demoReplaceInput(page, "#b-K", "", paced, 180);
    await closeSettings(page, paced, 200);
    await runBrowserSearch(page, paced, 400);
    await expect(page.locator("#b-records")).toContainText("Records");
  });
  await demo.capture(page, "extra-ops-chart", "Cost vs. n chart with ^ and ! enabled drops below the classic 3·log₃ n curve.");

  await narrator.speakDuring(page, NARRATION.hueSweep, async () => {
    await setSettingsDock(page, true, paced, 220);
    await selectSettingsTab(page, "tab-vis", paced, 220);
    await demoSweepSlider(page, "#hue", 155, paced, { steps: 18, durationMs: 750, pauseAfterMs: 350 });
    await demoSweepSlider(page, "#hue", 35, paced, { steps: 18, durationMs: 750, pauseAfterMs: 350 });
    await page.locator("#b-chart").scrollIntoViewIfNeeded();
  });
  await demo.capture(page, "live-hue-theme", "Recolored UI and canvas chart after sweeping the --hue theme slider.");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
