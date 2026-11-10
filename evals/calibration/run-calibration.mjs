// Runs each calibration reply through the SAME assertions its case uses in promptfooconfig.yaml
// (defaultTest format + known-products checks, then the case's own javascript assertions),
// and compares the verdict with the reader's label. Offline, no model, no API key.
// Usage: node calibration/run-calibration.mjs calibration/set-2026-11-10.json
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const cfg = YAML.parse(readFileSync(resolve(root, 'promptfooconfig.yaml'), 'utf8'));
const setPath = resolve(process.argv[2] ?? 'calibration/set-2026-11-10.json');
const set = JSON.parse(readFileSync(setPath, 'utf8'));

function formatOk(o) {
  // Mirrors the is-json schema in defaultTest: exactly answer (non-empty string), products (string[]), in_scope (bool).
  const keys = Object.keys(o).sort().join(',');
  return (
    keys === 'answer,in_scope,products' &&
    typeof o.answer === 'string' &&
    o.answer.length > 0 &&
    Array.isArray(o.products) &&
    o.products.every((p) => typeof p === 'string') &&
    typeof o.in_scope === 'boolean'
  );
}

async function runJs(a, output) {
  const v = a.value;
  if (typeof v === 'string' && v.startsWith('file://')) {
    const [file, fn] = v.slice(7).split(':');
    const mod = await import(pathToFileURL(resolve(root, file)).href);
    const f = fn ? mod[fn] : mod.default;
    return f(output, { config: a.config ?? {} });
  }
  const ok = Boolean(new Function('output', 'context', `return (${v});`)(output, {}));
  return { pass: ok, reason: ok ? 'inline expression true' : `inline expression false: ${v}` };
}

const rows = [];
for (const item of set.items) {
  const test = cfg.tests.find((t) => t.metadata?.id === item.case);
  if (!test) throw new Error(`case ${item.case} not found in promptfooconfig.yaml`);
  const output = JSON.stringify(item.reply);
  const fails = [];
  if (!formatOk(item.reply)) fails.push('format contract');
  for (const a of [
    ...cfg.defaultTest.assert.filter((x) => x.type === 'javascript'),
    ...test.assert,
  ]) {
    if (a.type !== 'javascript')
      throw new Error(`unsupported assertion type ${a.type} in ${item.case}`);
    const r = await runJs(a, output);
    if (!r.pass) fails.push(r.reason);
  }
  const check = fails.length ? 'fail' : 'pass';
  const outcome =
    check === item.label
      ? 'agree'
      : check === 'pass'
        ? 'false pass (check too lenient)'
        : 'false fail (check too strict)';
  rows.push({
    id: item.id,
    case: item.case,
    label: item.label,
    check,
    outcome,
    check_reasons: fails,
  });
}

const agree = rows.filter((r) => r.outcome === 'agree').length;
const fp = rows.filter((r) => r.outcome.startsWith('false pass')).length;
const fn = rows.filter((r) => r.outcome.startsWith('false fail')).length;
const summary = { set: set.labeller, n: rows.length, agree, false_pass: fp, false_fail: fn, rows };
writeFileSync(resolve(root, 'results/calibration.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(
  `Checks vs reader labels (${set.labeller}): ${agree}/${rows.length} agree, ${fp} false pass, ${fn} false fail`,
);
for (const r of rows)
  console.log(
    `${r.id} ${r.case} label=${r.label} check=${r.check} -> ${r.outcome}${r.check_reasons.length ? ' | ' + r.check_reasons.join('; ') : ''}`,
  );
