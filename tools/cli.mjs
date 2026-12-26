#!/usr/bin/env node
/**
 * Number Circuits — Headless Node.js CLI
 *
 * Subcommands:
 *   run      --config <file.json | url> [--N 1000] [--K ''] [--pow 0|1] [--fact 0|1] [--out dir]
 *   sweep    [--out dir]
 *   discover [--out dir]
 *   verify   [--recipes <path>]
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Aggregator, costBound } from '../src/engine/aggregator.js';
import { minimalTable, records, spectrum } from '../src/engine/projections.js';
import { exampleTree } from '../src/engine/reconstruct.js';
import { print } from '../src/expr/printer.js';
import {
  RECIPES_SCHEMA_URI,
  buildConfigEnvelope,
  buildShareUrl,
  loadConfigInput,
  loadRecipesFile,
} from '../../../scripts/lib/experiment-cli-kit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_ROOT = path.resolve(__dirname, '..');
const SLUG = 'number-circuits';

const DEFAULTS = {
  view: 'calc',
  calcMode: 'expr',
  calcInput: '(1+1)*(1+1+1)',
  opPow: false,
  opFact: false,
  bN: 1000,
  bK: '',
  bMode: 'value',
  bMinimal: true,
  bIdentity: false,
  hue: 275,
};

const URL_KEYS = {
  view: 'view',
  calcMode: 'cmode',
  calcInput: 'expr',
  opPow: 'pow',
  opFact: 'fact',
  bN: 'N',
  bK: 'K',
  bMode: 'bmode',
  bMinimal: 'min',
  bIdentity: 'id',
  hue: 'hue',
};

const KEY_TO_PROP = Object.fromEntries(Object.entries(URL_KEYS).map(([p, k]) => [k, p]));

function toBool(v, fallback) {
  if (v === undefined || v === null) return fallback;
  if (typeof v === 'boolean') return v;
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return fallback;
}

function normalizeParams(raw = {}) {
  const mapped = {};
  for (const [k, v] of Object.entries(raw)) {
    mapped[KEY_TO_PROP[k] || k] = v;
  }
  const p = { ...DEFAULTS, ...mapped };
  p.opPow = toBool(p.opPow, false);
  p.opFact = toBool(p.opFact, false);
  p.bN = Math.max(1, Math.min(100000, Number(p.bN) || 1000));
  p.bK = p.bK === undefined || p.bK === null || p.bK === '' ? '' : String(Math.max(1, Math.min(1000, Number(p.bK))));
  p.bMinimal = toBool(p.bMinimal, true);
  p.bIdentity = toBool(p.bIdentity, false);
  p.hue = Number(p.hue ?? 275);
  return p;
}

function diffFromDefaults(p) {
  const diff = {};
  for (const [k, defVal] of Object.entries(DEFAULTS)) {
    if (p[k] !== undefined && p[k] !== defVal) diff[k] = p[k];
  }
  return diff;
}

function toUrlParams(diff) {
  const out = {};
  for (const [k, v] of Object.entries(diff)) {
    out[URL_KEYS[k] || k] = v;
  }
  return out;
}

export function runCircuitSearch(rawParams) {
  const p = normalizeParams(rawParams);
  const K = p.bK ? Number(p.bK) : costBound(p.bN);
  const agg = new Aggregator({
    N: p.bN,
    K,
    mode: p.bMode,
    minimalOnly: p.bMinimal,
    includeIdentity: p.bIdentity,
    ops: { pow: p.opPow, fact: p.opFact },
  });

  const series = [];
  agg.run((lvl) => {
    series.push({
      costLevel: lvl.level,
      newValues: lvl.newValues,
      totalValues: lvl.totalValues,
    });
  });

  const rows = minimalTable(agg.store);
  const recs = records(rows);
  let belowClassicalBound = 0;
  let maxCost = 0;
  let maxCostN = 1;
  let maxReps = 0;
  let maxRepsN = 1;
  let costSum = 0;

  for (const r of rows) {
    costSum += r.cost;
    if (r.n > 1 && r.cost < 3 * (Math.log(r.n) / Math.log(3)) - 1e-9) {
      belowClassicalBound++;
    }
    if (r.cost > maxCost) {
      maxCost = r.cost;
      maxCostN = r.n;
    }
    if (r.count > maxReps) {
      maxReps = r.count;
      maxRepsN = r.n;
    }
  }

  const probeVals = [6, 11, 12, 27, 47, 64, 720].filter((v) => v <= p.bN);
  const probes = {};
  for (const v of probeVals) {
    const c = agg.store.minCost(v);
    if (c !== undefined) {
      const ex = exampleTree(agg.store, v, c);
      probes[v] = {
        cost: c,
        reps: agg.store.get(v, c)?.count ?? 0,
        example: ex ? print(ex) : '',
        ...(p.bMinimal ? {} : { spectrum: spectrum(agg.store, v) }),
      };
    }
  }

  const diff = diffFromDefaults(p);
  const envelope = buildConfigEnvelope({
    experiment: SLUG,
    version: 1,
    params: diff,
  });
  const url = buildShareUrl({
    baseHref: '../../index.html',
    params: toUrlParams(diff),
    autoplay: p.view === 'browser' ? true : undefined,
  });

  return {
    experiment: SLUG,
    params: diff,
    resolvedParams: p,
    envelope,
    url,
    metrics: {
      N: p.bN,
      K,
      levelsCompleted: agg.level,
      uniqueValuesReached: rows.length,
      meanCost: Number((rows.length > 0 ? costSum / rows.length : 0).toFixed(4)),
      maxCost,
      maxCostN,
      maxReps,
      maxRepsN,
      belowClassicalBound,
      topRecord: recs.length ? recs[recs.length - 1] : null,
      probes,
    },
    series,
  };
}

function parseArgs(argv) {
  const cmd = argv[0] && !argv[0].startsWith('-') ? argv[0] : 'help';
  const flags = {};
  for (let i = cmd === 'help' ? 0 : 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = next;
        i++;
      }
    }
  }
  return { cmd, flags };
}

function buildSweepCandidates() {
  return [
    {
      label: 'classical-sandwich-N1000',
      params: { view: 'browser', bN: 1000, opPow: false, opFact: false },
    },
    {
      label: 'powers-enabled-N1000',
      params: { view: 'browser', bN: 1000, opPow: true, opFact: false },
    },
    {
      label: 'factorial-collapse-N1000',
      params: { view: 'browser', bN: 1000, opPow: false, opFact: true },
    },
    {
      label: 'super-ops-pow-fact-N1000',
      params: { view: 'browser', bN: 1000, opPow: true, opFact: true },
    },
    {
      label: 'exhaustive-tree-spectrum-N30-K8',
      params: { view: 'browser', bN: 30, bK: '8', bMode: 'tree', bMinimal: false },
    },
    {
      label: 'budget-frontier-N1000-K10',
      params: { view: 'browser', bN: 1000, bK: '10', opPow: false, opFact: false },
    },
  ];
}

function cmdRun(flags) {
  let raw = {};
  if (flags.config) {
    const loaded = loadConfigInput(flags.config);
    Object.assign(raw, loaded.params);
  }
  for (const [k, v] of Object.entries(flags)) {
    if (k !== 'config' && k !== 'out') raw[k] = v;
  }
  const result = runCircuitSearch(raw);
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ ...result, series: undefined }, null, 2) + '\n');
    writeFileSync(path.join(outDir, 'timeseries.jsonl'), result.series.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  console.log(JSON.stringify({ ...result, series: undefined }, null, 2));
}

function cmdSweep(flags) {
  const rows = buildSweepCandidates().map((c) => ({ label: c.label, ...runCircuitSearch(c.params) }));
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'results.jsonl'),
      rows.map((r) => JSON.stringify({ label: r.label, params: r.params, metrics: r.metrics, url: r.url })).join('\n') + '\n'
    );
  }
  console.table(
    rows.map((r) => ({
      label: r.label,
      N: r.metrics.N,
      reached: r.metrics.uniqueValuesReached,
      meanC: r.metrics.meanCost,
      maxC: `${r.metrics.maxCost} (n=${r.metrics.maxCostN})`,
      below3log3: r.metrics.belowClassicalBound,
      C64: r.metrics.probes[64]?.cost ?? '-',
      C720: r.metrics.probes[720]?.cost ?? '-',
    }))
  );
}

function cmdDiscover(flags) {
  const rows = buildSweepCandidates().map((c) => ({ label: c.label, ...runCircuitSearch(c.params) }));
  const catalog = {
    $schema: RECIPES_SCHEMA_URI,
    experiment: SLUG,
    recipes: rows.map((r, i) => ({
      id: `R${i + 1}-${r.label}`,
      phenomenonId: `P${i + 1}`,
      title: r.label,
      regime: r.metrics.belowClassicalBound > 0 ? 'super-exponential-collapse' : 'classical-mahler-popken',
      envelope: r.envelope,
      launchFlags: { autoplay: true },
      url: r.url,
      metrics: r.metrics,
      summary: `Discovered ${r.label}: reached=${r.metrics.uniqueValuesReached}/${r.metrics.N}, meanCost=${r.metrics.meanCost}, below3log3=${r.metrics.belowClassicalBound}.`,
    })),
  };
  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'recipes.json'), JSON.stringify(catalog, null, 2) + '\n');
  } else {
    console.log(JSON.stringify(catalog, null, 2));
  }
}

function cmdVerify(flags) {
  let failures = 0;
  const check = (name, ok, detail) => {
    console.log(`[verify] ${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
    if (!ok) failures++;
  };

  // 1. Classical Mahler-Popken exact values & sandwich bound
  const cl = runCircuitSearch({ view: 'browser', bN: 1000 });
  const c11 = cl.metrics.probes[11]?.cost;
  const c12 = cl.metrics.probes[12]?.cost;
  const c27 = cl.metrics.probes[27]?.cost;
  const c47 = cl.metrics.probes[47]?.cost;
  check(
    'classical-mahler-popken',
    c11 === 8 && c12 === 7 && c27 === 9 && c47 === 13 && cl.metrics.belowClassicalBound === 0,
    `C(11)=${c11}, C(12)=${c12}, C(27)=${c27}, C(47)=${c47}, violations of 3log3=${cl.metrics.belowClassicalBound}`
  );

  // 2. Super-operator collapse: C_pow(64)=7, C_fact(720)=3
  const pf = runCircuitSearch({ view: 'browser', bN: 1000, opPow: true, opFact: true });
  check(
    'super-operator-collapse',
    pf.metrics.probes[64]?.cost <= 7 && pf.metrics.probes[720]?.cost === 3 && pf.metrics.belowClassicalBound > 500,
    `C_pf(64)=${pf.metrics.probes[64]?.cost}, C_pf(720)=${pf.metrics.probes[720]?.cost}, below3log3=${pf.metrics.belowClassicalBound}`
  );

  // 3. Recipes check
  const recipesPath = flags.recipes
    ? path.resolve(flags.recipes)
    : path.join(EXP_ROOT, 'docs', 'education', 'recipes.json');
  if (flags.recipes || existsSync(recipesPath)) {
    const catalog = loadRecipesFile(recipesPath);
    check('recipes-schema', catalog.$schema === RECIPES_SCHEMA_URI && catalog.experiment === SLUG, `${catalog.recipes.length} recipes`);
    for (const r of catalog.recipes) {
      const res = runCircuitSearch(r.envelope?.params || {});
      const urlOk = typeof r.url === 'string' && r.url.startsWith('../../index.html');
      check(`recipe:${r.id}`, urlOk && res.metrics.uniqueValuesReached > 0, `reached=${res.metrics.uniqueValuesReached}, meanCost=${res.metrics.meanCost}, below3log3=${res.metrics.belowClassicalBound}`);
    }
  }

  if (failures > 0) process.exitCode = 1;
}

const { cmd, flags } = parseArgs(process.argv.slice(2));
switch (cmd) {
  case 'run': cmdRun(flags); break;
  case 'sweep': cmdSweep(flags); break;
  case 'discover': cmdDiscover(flags); break;
  case 'verify': cmdVerify(flags); break;
  default:
    console.log(`Number Circuits CLI
Usage:
  node tools/cli.mjs run --config <file.json | url> [--N 1000] [--pow 0|1] [--fact 0|1] [--out dir]
  node tools/cli.mjs sweep [--out dir]
  node tools/cli.mjs discover [--out dir]
  node tools/cli.mjs verify [--recipes docs/education/recipes.json]
`);
}
