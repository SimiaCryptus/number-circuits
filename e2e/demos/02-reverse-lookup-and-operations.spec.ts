import { test, expect } from "@playwright/test";
import {
  closeSettings,
  demoReplaceInput,
  demoSelect,
  demoSetCheckbox,
  installDemoCursor,
  openSettings,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Instead of guessing expressions by hand, the calculator can also work in reverse: give it any integer and it enumerates every minimal circuit.",
  switchReverse:
    "Let's switch to Integer mode and look up twelve. We get its minimal cost of seven, every distinct minimal circuit, and a tree diagram.",
  primeFortySeven:
    "Now let's try forty-seven, a prime number. Because it cannot factor directly, every minimal circuit must step through addition, pushing its cost to twelve.",
  enablePow:
    "What if we bend the rules and allow exponentiation? Watch what happens when we look up sixty-four with powers enabled: its cost drops from twelve down to seven.",
  enableFact:
    "Now let's enable factorial as well and look up seven hundred twenty. Six factorial is three factorial, factorial—so seven hundred twenty costs just three ones!",
  verifyExpr:
    "Switching back to Expression mode, we can enter three factorial, factorial directly and inspect its sleek vertical circuit tree.",
  closing:
    "Next, we open the Browser tab to map out the entire integer complexity landscape at once.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-reverse-lookup-and-operations",
    title: "Episode 2 — Reverse Lookup & Extra Operations",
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

test("Episode 2: Reverse integer lookup, exponents, and factorials", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Reverse Lookup & Extra Operations",
    subtitle: "Enumerate all minimal circuits for any integer and test exponentiation and factorial.",
    commands: ["Integer → Minimal Reps", "^ Exponent", "! Factorial"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.switchReverse, async () => {
    await demoSelect(page, page.locator("#c-mode"), "int", paced, 300);
    await demoReplaceInput(page, "#c-input", "12", paced, 400);
    await expect(page.locator("#c-output")).toContainText("Minimal representations");
    await expect(page.locator("#c-output .reps li").first()).toBeVisible();
  });
  await demo.capture(page, "reverse-12", "Reverse lookup for n = 12 showing C(12) = 7 and all minimal recipes.");

  await narrator.speakDuring(page, NARRATION.primeFortySeven, async () => {
    await demoReplaceInput(page, "#c-input", "47", paced, 450);
    await expect(page.locator("#c-output")).toContainText("47");
    await expect(page.locator("#c-output .reps li").first()).toBeVisible();
  });
  await demo.capture(page, "reverse-47-prime", "Prime n = 47 requires addition steps, raising C(47) to 12.");

  await narrator.speakDuring(page, NARRATION.enablePow, async () => {
    await openSettings(page, paced, 220);
    await demoSetCheckbox(page, "#op-pow", true, paced, 250);
    await closeSettings(page, paced, 200);
    await demoReplaceInput(page, "#c-input", "64", paced, 450);
    await expect(page.locator("#c-output")).toContainText("^");
  });
  await demo.capture(page, "pow-64", "With exponentiation enabled, 64 drops to cost 7.");

  await narrator.speakDuring(page, NARRATION.enableFact, async () => {
    await openSettings(page, paced, 220);
    await demoSetCheckbox(page, "#op-fact", true, paced, 250);
    await closeSettings(page, paced, 200);
    await demoReplaceInput(page, "#c-input", "720", paced, 450);
    await expect(page.locator("#c-output")).toContainText("720");
    await expect(page.locator("#c-output")).toContainText("!");
  });
  await demo.capture(page, "fact-720", "With factorial enabled, 720 = ((1+1+1)!)! has minimal cost 3.");

  await narrator.speakDuring(page, NARRATION.verifyExpr, async () => {
    await demoSelect(page, page.locator("#c-mode"), "expr", paced, 300);
    await demoReplaceInput(page, "#c-input", "((1+1+1)!)!", paced, 450);
    await expect(page.locator("#c-output")).toContainText("720");
    await expect(page.locator("#c-output")).toContainText("yes");
  });
  await demo.capture(page, "expr-720-tree", "Expression tree for ((1+1+1)!)! = 720 at cost 3.");

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
