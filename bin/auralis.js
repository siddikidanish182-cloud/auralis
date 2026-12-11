#!/usr/bin/env node
/**
 * Auralis CLI
 *   auralis <url>                 pretty report in the terminal
 *   auralis <url> --json          raw JSON to stdout
 *   auralis <url> --out file.json save JSON report to a file
 */
import { writeFile } from 'node:fs/promises';
import { auditUrl } from '../src/core/engine.js';

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--'));
const asJson = args.includes('--json');
const outIdx = args.indexOf('--out');
const outFile = outIdx > -1 ? args[outIdx + 1] : null;

const c = process.stdout.isTTY
  ? { b: (s) => `\x1b[1m${s}\x1b[0m`, dim: (s) => `\x1b[2m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`, yel: (s) => `\x1b[33m${s}\x1b[0m`, grn: (s) => `\x1b[32m${s}\x1b[0m`, org: (s) => `\x1b[38;5;209m${s}\x1b[0m` }
  : new Proxy({}, { get: () => (s) => s });

const bar = (score) => {
  const filled = Math.round((score ?? 0) / 5);
  const paint = score >= 78 ? c.grn : score >= 55 ? c.yel : c.red;
  return paint('█'.repeat(filled)) + c.dim('░'.repeat(20 - filled));
};

if (!url || args.includes('--help')) {
  console.log(`\n  ${c.org('◆ Auralis')} ${c.dim('— Website Design Intelligence')}\n\n  Usage: auralis <url> [--json] [--out report.json]\n`);
  process.exit(url ? 0 : 1);
}

try {
  if (!asJson) console.log(`\n  ${c.org('◆ Auralis')} ${c.dim('auditing')} ${url} …`);
  const report = await auditUrl(url);
  if (outFile) await writeFile(outFile, JSON.stringify(report, null, 2));
  if (asJson) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    process.exit(0);
  }

  console.log(`\n  ${c.b(report.meta.title)}  ${c.dim(report.meta.url)}`);
  console.log(`\n  Overall  ${c.b(String(report.score).padStart(3))}/100  Grade ${c.b(report.grade)}  ${c.dim(`→ ${report.potentialScore} after top fixes`)}`);
  console.log(`  ${c.dim(report.verdict)}\n`);
  for (const cat of report.categories) {
    console.log(`  ${cat.label.padEnd(24)} ${bar(cat.score)} ${String(cat.score ?? '—').padStart(3)}`);
  }
  console.log(`\n  ${c.b('Priority action plan')}`);
  report.actionPlan.forEach((f, i) => {
    const sev = f.severity === 'critical' ? c.red : f.severity === 'high' ? c.org : c.yel;
    console.log(`\n  ${i + 1}. ${c.b(f.title)}  ${sev(f.severity.toUpperCase())} ${c.dim(`· ${f.effortLabel}`)}`);
    console.log(`     ${f.message}`);
    console.log(`     ${c.grn('Fix:')} ${f.fix}`);
  });
  console.log(`\n  ${c.dim(`${report.summary.passed} passed · ${report.summary.warnings} warnings · ${report.summary.failed} failed · ${report.meta.durationMs}ms`)}\n`);
  if (outFile) console.log(`  ${c.dim(`Saved full report to ${outFile}`)}\n`);
} catch (err) {
  console.error(`\n  ${c.red('✖')} ${err.message}\n`);
  process.exit(1);
}
