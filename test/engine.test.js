import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { auditHtml, grade } from '../src/core/engine.js';
import { RULES } from '../src/rules/index.js';
import { parseColor, contrastRatio } from '../src/utils/color.js';
import { normalizeUrl } from '../src/core/fetcher.js';

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

test('every rule is fully documented', () => {
  const ids = new Set();
  for (const rule of RULES) {
    assert.ok(!ids.has(rule.id), `duplicate id ${rule.id}`);
    ids.add(rule.id);
    for (const key of ['title', 'why', 'fix', 'severity', 'effort', 'category']) assert.ok(rule[key], `${rule.id} missing ${key}`);
    assert.equal(typeof rule.check, 'function');
  }
});

test('modern, well-built site scores highly', async () => {
  const report = auditHtml(await fixture('modern.html'), { headers: { 'content-encoding': 'br' } });
  assert.ok(report.score >= 85, `expected >= 85, got ${report.score}`);
  assert.equal(report.summary.failed, 0, JSON.stringify(report.findings.filter((f) => f.status === 'failed'), null, 1));
});

test('outdated site scores poorly and surfaces critical issues', async () => {
  const report = auditHtml(await fixture('outdated.html'), { url: 'http://old.example/' });
  assert.ok(report.score < 45, `expected < 45, got ${report.score}`);
  const failed = new Set(report.findings.filter((f) => f.status === 'failed').map((f) => f.id));
  for (const id of ['lay-viewport', 'tru-https', 'con-placeholder', 'vis-deprecated', 'vis-contrast', 'fi-headline']) {
    assert.ok(failed.has(id), `expected ${id} to fail`);
  }
  assert.ok(report.actionPlan.length > 0);
  assert.ok(report.potentialScore > report.score);
});

test('report never throws on empty or malformed HTML', () => {
  for (const html of ['', '<html>', '<div><p>unclosed', '<body style="color:">x</body>']) {
    const report = auditHtml(html);
    assert.equal(typeof report.score, 'number');
  }
});

test('colour utilities', () => {
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(parseColor('rgb(0 0 0 / 50%)').a, 0.5);
  assert.equal(Math.round(contrastRatio(parseColor('#000'), parseColor('#fff'))), 21);
});

test('grading bands', () => {
  assert.equal(grade(96), 'A+');
  assert.equal(grade(80), 'B');
  assert.equal(grade(10), 'F');
});

test('url normalisation', () => {
  assert.equal(normalizeUrl('example.com').href, 'https://example.com/');
  assert.throws(() => normalizeUrl('ftp://example.com'));
  assert.throws(() => normalizeUrl(''));
});
