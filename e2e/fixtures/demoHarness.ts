import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Page } from "@playwright/test";
import {
  DemoNarrator,
  DemoReport,
} from "../../../../packages/e2e-demo-kit/dist/index.js";
import { createSplashHelpers } from "./splash";
import {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
} from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "number-circuits";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
const EXPERIMENT_REL_URL = "/experiments/number-circuits/index.html";
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Number Circuits",
  repoUrl: "https://math.cognotik.com/experiments/number-circuits/index.html",
  installCmd: "cd experiments/number-circuits && python3 -m http.server 8080",
});

export const { showIntroSplash, showOutroSplash } = splash;

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const mathRootPrefix = MATH_ROOT.endsWith(path.sep)
    ? MATH_ROOT
    : `${MATH_ROOT}${path.sep}`;

  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (filePath !== MATH_ROOT && !filePath.startsWith(mathRootPrefix)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}${EXPERIMENT_REL_URL}`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Wait two animation frames so DOM and canvas updates settle.
 */
export async function waitForRender(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Wait until the revamped Number Circuits experiment shell and calculator are ready.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  await page.locator("#app.exp-app").waitFor({ state: "visible" });
  await page.locator("header.exp-hud").waitFor({ state: "visible" });
  await page.locator("#c-output .kv").waitFor({ state: "visible" });
  await waitForRender(page);
}

/**
 * Read the HUD telemetry / progress status text.
 */
export async function readProgress(page: Page): Promise<string> {
  return ((await page.locator("#b-progress").textContent()) ?? "").trim();
}

/**
 * Open the centralized Settings popup if it is currently closed.
 */
export async function openSettings(
  page: Page,
  paced: boolean,
  pauseAfterMs = 260,
): Promise<void> {
  const popup = page.locator("#settings-popup");
  if (await popup.isHidden()) {
    await demoClick(page, page.locator("#btn-settings"), paced, pauseAfterMs);
    await popup.waitFor({ state: "visible" });
    await waitForRender(page);
  }
}

/**
 * Close the centralized Settings popup if it is currently open.
 */
export async function closeSettings(
  page: Page,
  paced: boolean,
  pauseAfterMs = 220,
): Promise<void> {
  const popup = page.locator("#settings-popup");
  if (await popup.isVisible()) {
    await demoClick(
      page,
      page.locator("#btn-close-settings"),
      paced,
      pauseAfterMs,
    );
    await popup.waitFor({ state: "hidden" });
    await waitForRender(page);
  }
}

/**
 * Dock or undock the Settings popup (opens Settings first if needed).
 */
export async function setSettingsDock(
  page: Page,
  docked: boolean,
  paced: boolean,
  pauseAfterMs = 260,
): Promise<void> {
  await openSettings(page, paced, 180);
  const currentDock = await page.locator("#app").getAttribute("data-dock");
  const isDocked = currentDock === "right" || currentDock === "left";
  if (isDocked !== docked) {
    await demoClick(page, page.locator("#btn-dock"), paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Switch to a Settings tab (`tab-circuit`, `tab-tools`, `tab-vis`, `tab-about`).
 */
export async function selectSettingsTab(
  page: Page,
  tabId: string,
  paced: boolean,
  pauseAfterMs = 240,
): Promise<void> {
  await openSettings(page, paced, 180);
  const tab = page.locator(`#settings-popup [role="tab"]#${tabId}`);
  const selected = await tab.getAttribute("aria-selected");
  if (selected !== "true") {
    await demoClick(page, tab, paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Expand a collapsible `<details class="exp-section">` by its `data-section-id`.
 */
export async function expandSection(
  page: Page,
  sectionId: string,
  paced: boolean,
  pauseAfterMs = 200,
): Promise<void> {
  const details = page.locator(
    `#settings-popup details.exp-section[data-section-id="${sectionId}"]`,
  );
  const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!isOpen) {
    await demoClick(
      page,
      details.locator(":scope > summary.exp-section-summary"),
      paced,
      pauseAfterMs,
    );
    await waitForRender(page);
  }
}

/**
 * Ensure a control matching `selector` is visible and interactable:
 * if it lives inside `#settings-popup`, opens Settings, selects its owning tab,
 * expands any collapsed ancestor `<details class="exp-section">`, and scrolls it into view.
 */
export async function ensureControlVisible(
  page: Page,
  selector: string,
  paced: boolean,
): Promise<void> {
  const loc = page.locator(selector).first();
  const info = await loc.evaluate((el) => {
    const popup = el.closest("#settings-popup");
    if (!popup) return { inPopup: false, tabId: null as string | null, sections: [] as string[] };
    const panel = el.closest<HTMLElement>('[role="tabpanel"]');
    const tabId = panel?.getAttribute("aria-labelledby") ?? null;
    const sections: string[] = [];
    let cur: Element | null = el.closest("details.exp-section");
    while (cur) {
      const sid = cur.getAttribute("data-section-id");
      if (sid && !(cur as HTMLDetailsElement).open) {
        sections.unshift(sid);
      }
      cur = cur.parentElement?.closest("details.exp-section") ?? null;
    }
    return { inPopup: true, tabId, sections };
  });

  if (info.inPopup) {
    await openSettings(page, paced, 180);
    if (info.tabId) {
      await selectSettingsTab(page, info.tabId, paced, 200);
    }
    for (const sid of info.sections) {
      await expandSection(page, sid, paced, 180);
    }
  }
  await loc.scrollIntoViewIfNeeded();
}

/**
 * Switch between the Calculator (`calc`) and Browser (`browser`) views via the HUD.
 */
export async function goToTab(
  page: Page,
  tab: "calc" | "browser",
  paced: boolean,
  pauseAfterMs = 350,
): Promise<void> {
  const btn = page.locator(`header.exp-hud button.tab[data-tab="${tab}"]`);
  await demoClick(page, btn, paced, pauseAfterMs);
  await waitForRender(page);
}

/**
 * Toggle a checkbox to a desired boolean state using `demoClick`.
 */
export async function demoSetCheckbox(
  page: Page,
  selector: string,
  checked: boolean,
  paced: boolean,
  pauseAfterMs = 250,
): Promise<void> {
  await ensureControlVisible(page, selector, paced);
  const input = page.locator(selector);
  const current = await input.isChecked();
  if (current !== checked) {
    await demoClick(page, input, paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Clear an input and type a new value with optional pacing.
 */
export async function demoReplaceInput(
  page: Page,
  selector: string,
  value: string,
  paced: boolean,
  pauseAfterMs = 350,
): Promise<void> {
  await ensureControlVisible(page, selector, paced);
  const input = page.locator(selector);
  if (paced) {
    await demoClick(page, input, paced, 150);
    await input.fill("");
    await page.waitForTimeout(80);
    if (value.length > 0) {
      await input.pressSequentially(value, { delay: 38 });
    } else {
      await input.dispatchEvent("input");
    }
    await waitForRender(page);
    await page.waitForTimeout(pauseAfterMs);
  } else {
    await input.fill(value);
    await waitForRender(page);
  }
}

/**
 * Smoothly animate a range slider (`<input type="range">`) to `targetValue`,
 * moving the visible cursor along the track when `paced` is true.
 */
export async function demoSweepSlider(
  page: Page,
  selector: string,
  targetValue: number,
  paced: boolean,
  options: { steps?: number; durationMs?: number; pauseAfterMs?: number } = {},
): Promise<void> {
  const { steps = 20, durationMs = 700, pauseAfterMs = 250 } = options;
  await ensureControlVisible(page, selector, paced);
  const slider = page.locator(selector);
  await slider.scrollIntoViewIfNeeded();

  const meta = await slider.evaluate((el) => {
    const input = el as HTMLInputElement;
    return {
      min: parseFloat(input.min || "0"),
      max: parseFloat(input.max || "1"),
      cur: parseFloat(input.value || "0"),
    };
  });

  if (!paced) {
    await slider.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = String(val);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, targetValue);
    await waitForRender(page);
    return;
  }

  const box = await slider.boundingBox();
  const fracFor = (v: number) =>
    meta.max === meta.min
      ? 0.5
      : Math.max(0, Math.min(1, (v - meta.min) / (meta.max - meta.min)));

  if (box) {
    const startX = box.x + 8 + (box.width - 16) * fracFor(meta.cur);
    const y = box.y + box.height / 2;
    await page.mouse.move(startX, y, { steps: 12 });
    await page.waitForTimeout(80);
  }

  const stepDelay = Math.max(16, Math.round(durationMs / steps));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const val = Math.round(meta.cur + (targetValue - meta.cur) * t);
    if (box) {
      const x = box.x + 8 + (box.width - 16) * fracFor(val);
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y, { steps: 1 });
    }
    await slider.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, val);
    await page.waitForTimeout(stepDelay);
  }

  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, targetValue);
  await waitForRender(page);
  await page.waitForTimeout(pauseAfterMs);
}

/**
 * Click the Browser Run button and wait until the Web Worker finishes.
 */
export async function runBrowserSearch(
  page: Page,
  paced: boolean,
  pauseAfterMs = 350,
): Promise<void> {
  await demoClick(page, page.locator("#b-run"), paced, 150);
  await page.waitForFunction(() => {
    const el = document.querySelector("#b-progress");
    return !!el && (el.textContent ?? "").includes("done");
  }, { timeout: 30_000 });
  await waitForRender(page);
  if (paced) {
    await page.waitForTimeout(pauseAfterMs);
  }
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    experimentHref: "../../../index.html",
    companionHref: "../../../../../companion/number-circuits/index.html",
  });
  const narrator = new DemoNarrator({
    onSpeak: (text) => demo.logNarration(text),
  });

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  }

  const server = await startStaticAppServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}
