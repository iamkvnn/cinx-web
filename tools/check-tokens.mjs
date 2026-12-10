// Token ratchet (UI v2 step 1): counts one-off style values per file in src/ (TS/TSX, src/dev excluded) and
// fails when a file has more than tools/token-baseline.json allows, or a new file has any.
//   node tools/check-tokens.mjs            check (part of `pnpm lint`)
//   node tools/check-tokens.mjs --update   lower the baseline after a migration; refuses if any file grew
//   node tools/check-tokens.mjs --count <file...>   print counts for the given files, no baseline involved
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = path.join(ROOT, "tools", "token-baseline.json");

// what the closed scales in src/styles/globals.css replace; layout calc()s and arbitrary variants stay allowed
const RULES = {
  "text-size": /\btext-\[[0-9.]+(px|rem|em)\]/g,
  radius: /\brounded(-[trblse]{1,2})?-\[[^\]]+\]/g,
  shadow: /\bshadow-\[[^\]]+\]/g,
  hex: /\[#[0-9a-fA-F]{3,8}\b/g,
  "z-index": /\bz-(\[[^\]]+\]|\d+)(?![\w-])/g,
  tracking: /\btracking-\[[^\]]+\]/g,
  leading: /\bleading-\[[^\]]+\]/g,
  spacing: /\b-?(p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y)-\[[^\]]+\]/g,
  breakpoint: /\b(max|min)-\[\d+px\]:/g,
  // a class string that scrolls without naming its scrollbar shows the OS default, wide and grey
  scroller: /(["'`])(?!(?:(?!\1).)*(?:scrollbar-thin|quiet-scroll|scrollbar-width:none))(?:(?!\1).)*\boverflow(?:-[xy])?-(?:auto|scroll)\b(?:(?!\1).)*\1/g,
};

function count(file) {
  const text = readFileSync(file, "utf8");
  const byKind = {};
  let total = 0;
  for (const [kind, re] of Object.entries(RULES)) {
    const n = (text.match(re) ?? []).length;
    if (n) byKind[kind] = n;
    total += n;
  }
  return { total, byKind };
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (full !== path.join(ROOT, "src", "dev")) walk(full, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const args = process.argv.slice(2);
if (args[0] === "--count") {
  let sum = 0;
  for (const f of args.slice(1)) {
    const c = count(f);
    sum += c.total;
    console.log(`${String(c.total).padStart(4)}  ${f}  ${JSON.stringify(c.byKind)}`);
  }
  console.log(`${String(sum).padStart(4)}  total`);
  process.exit(0);
}

const current = Object.fromEntries(
  walk(path.join(ROOT, "src"))
    .map((f) => [path.relative(ROOT, f).replaceAll("\\", "/"), count(f).total])
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a.localeCompare(b)),
);
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};
const grew = Object.entries(current).filter(([f, n]) => n > (baseline[f] ?? 0));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

if (args[0] === "--update") {
  if (grew.length && existsSync(BASELINE)) {
    console.error(`token ratchet: not updating, ${grew.length} file(s) grew:\n${grew.map(([f, n]) => `  ${f}: ${baseline[f] ?? 0} → ${n}`).join("\n")}`);
    process.exit(1);
  }
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`token ratchet: baseline ${sum(baseline)} → ${sum(current)} across ${Object.keys(current).length} files`);
  process.exit(0);
}

if (grew.length) {
  console.error("token ratchet: one-off style values grew. Use the tokens in src/styles/globals.css (text-*, rounded-*, shadow-xs…lg, z-sticky…z-toast, duration-fast…slow) instead. A `scroller` is an overflow-auto/scroll class string with no scrollbar style: add scrollbar-thin, quiet-scroll or [scrollbar-width:none] to the same string:");
  for (const [f, n] of grew) console.error(`  ${f}: ${baseline[f] ?? 0} allowed, ${n} now  ${JSON.stringify(count(path.join(ROOT, f)).byKind)}`);
  process.exit(1);
}
const shrank = Object.entries(baseline).filter(([f, n]) => (current[f] ?? 0) < n).length;
console.log(`token ratchet: ${sum(current)} one-off values (baseline ${sum(baseline)})${shrank ? `; ${shrank} file(s) shrank, run with --update to lock it in` : ""}`);
