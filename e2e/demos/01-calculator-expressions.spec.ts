import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoReplaceInput,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Number Circuits, an interactive lab for integer complexity. Every whole number must be built from nothing but the digit one, addition, and multiplication.",
  defaultSix:
    "Here is six built as two times three. It uses only five ones, which the calculator confirms is minimal, alongside its canonical form and circuit tree.",
  sevenLong:
    "Clicking the seven chip adds seven ones in a row. The calculator immediately flags it as non-minimal and shows a cheaper six-one recipe.",
  twentySeven:
    "Multiplying threes is the fastest way to grow. Three times three times three reaches twenty-seven using only nine ones, right on the theoretical lower bound.",
  oopsEleven:
    "Gluing digits together is forbidden. Typing eleven triggers a live syntax diagnostic highlighting the exact character where the expression breaks.",
  customTwelve:
    "Let's type a custom circuit for twelve: three times four. That costs seven ones—actually cheaper than eleven, which costs eight.",
  closing:
    "In the next episode, we flip the calculator around to search minimal circuits for any integer and unlock extra operations.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-calculator-expressions",
    title: "Episode 1 — Building Numbers from Ones",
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

test("Episode 1: Calculator expressions, minimal cost, and circuit trees", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Building Numbers from Ones",
    subtitle: "Evaluate arithmetic circuits, verify minimal cost, and inspect live expression trees.",
    commands: ["Expression Evaluator", "Minimal Cost", "Circuit Tree"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#c-output .kv")).toBeVisible();
  await expect(page.locator("#c-output .tree")).toBeVisible();

  await narrator.say(page, NARRATION.intro);
  await narrator.say(page, NARRATION.defaultSix);
  await demo.capture(page, "default-six", "Default expression (1+1)*(1+1+1) = 6 at minimal cost 5.");

  await narrator.speakDuring(page, NARRATION.sevenLong, async () => {
    await demoClick(page, page.locator('button.chip[data-example="1+1+1+1+1+1+1"]'), paced, 500);
    await expect(page.locator("#c-output")).toContainText("no — C(7) = 6");
  });
  await demo.capture(page, "seven-non-minimal", "Seven built by pure addition is flagged as non-minimal.");

  await narrator.speakDuring(page, NARRATION.twentySeven, async () => {
    await demoClick(page, page.locator('button.chip[data-example="(1+1+1)*(1+1+1)*(1+1+1)"]'), paced, 500);
    await expect(page.locator("#c-output")).toContainText("27");
    await expect(page.locator("#c-output")).toContainText("yes");
  });
  await demo.capture(page, "twenty-seven-threes", "27 = 3×3×3 achieves minimal cost 9 by multiplying threes.");

  await narrator.speakDuring(page, NARRATION.oopsEleven, async () => {
    await demoClick(page, page.locator('button.chip[data-example="11"]'), paced, 500);
    await expect(page.locator("#c-output .error")).toContainText("digit concatenation is not allowed");
  });
  await demo.capture(page, "parse-error-eleven", "Live parser error highlighting forbidden digit concatenation.");

  await narrator.speakDuring(page, NARRATION.customTwelve, async () => {
    await demoReplaceInput(page, "#c-input", "(1+1+1)*(1+1+1+1)", paced, 500);
    await expect(page.locator("#c-output")).toContainText("12");
    await expect(page.locator("#c-output")).toContainText("yes");
  });
  await demo.capture(page, "custom-twelve", "Custom circuit (1+1+1)*(1+1+1+1) = 12 at minimal cost 7.");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
