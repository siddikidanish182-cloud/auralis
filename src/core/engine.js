/**
 * Auralis Design Intelligence engine.
 * Orchestrates fetching → context building → rule evaluation → scoring → report.
 */
import * as cheerio from 'cheerio';
import { config } from '../config.js';
import { RULES, CATEGORIES } from '../rules/index.js';
import { normalizeUrl, fetchPage, fetchStylesheets } from './fetcher.js';
import { buildContext } from './context.js';
import { detectTechnology } from './tech.js';

const SEVERITY_FACTOR = { critical: 4, high: 3, medium: 2, low: 1 };
const EFFORT_FACTOR = { quick: 1, medium: 1.5, large: 2.2 };
const EFFORT_LABEL = { quick: 'Quick win', medium: 'Moderate', large: 'Project' };

export function grade(score) {
  if (score >= 95) return 'A+';
  if (score >= 88) return 'A';
  if (score >= 78) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

function verdict(score) {
  if (score >= 88) return 'Excellent. This site already feels polished and professional — focus on fine-tuning for conversions.';
  if (score >= 78) return 'Strong foundation. A handful of targeted improvements will make it feel truly premium.';
  if (score >= 65) return 'Decent, but visitors will notice gaps. Fixing the priority items below will noticeably lift trust and enquiries.';
  if (score >= 50) return 'Below expectations. Several design and trust issues are likely costing this business customers.';
  return 'Needs a redesign. The site is likely turning visitors away — start with the critical items in the action plan.';
}

const statusOf = (score) => (score === null ? 'skipped' : score >= 0.9 ? 'passed' : score >= 0.5 ? 'warning' : 'failed');

function evaluate(ctx) {
  return RULES.map((rule) => {
    let outcome;
    try {
      outcome = rule.check(ctx);
    } catch (err) {
      outcome = { score: null, message: 'This check could not be completed for this page.', evidence: [], error: err.message };
    }
    const { score, message, evidence = [] } = outcome;
    const status = statusOf(score);
    const priority = score === null || status === 'passed'
      ? 0
      : +((rule.weight * (1 - score) * SEVERITY_FACTOR[rule.severity]) / EFFORT_FACTOR[rule.effort]).toFixed(2);
    return {
      id: rule.id,
      category: rule.category,
      categoryLabel: CATEGORIES[rule.category].label,
      title: rule.title,
      severity: rule.severity,
      effort: rule.effort,
      effortLabel: EFFORT_LABEL[rule.effort],
      weight: rule.weight,
      score,
      status,
      message,
      evidence,
      why: rule.why,
      fix: rule.fix,
      priority,
    };
  });
}

function scoreCategories(findings, override = {}) {
  return Object.entries(CATEGORIES).map(([id, meta]) => {
    const items = findings.filter((f) => f.category === id && f.score !== null);
    const total = items.reduce((s, f) => s + f.weight, 0);
    const earned = items.reduce((s, f) => s + f.weight * (override[f.id] ?? f.score), 0);
    const score = total ? Math.round((earned / total) * 100) : null;
    return {
      id,
      label: meta.label,
      blurb: meta.blurb,
      weight: meta.weight,
      score,
      grade: score === null ? '—' : grade(score),
      passed: items.filter((f) => f.status === 'passed').length,
      warnings: items.filter((f) => f.status === 'warning').length,
      failed: items.filter((f) => f.status === 'failed').length,
    };
  });
}

function overall(categories) {
  const scored = categories.filter((c) => c.score !== null);
  const totalWeight = scored.reduce((s, c) => s + c.weight, 0) || 1;
  return Math.round(scored.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight);
}

/** Pure analysis step — no network. Used by the API, the CLI and the test-suite. */
export function analyze(ctx, { startedAt = Date.now() } = {}) {
  const findings = evaluate(ctx);
  const categories = scoreCategories(findings);
  const score = overall(categories);

  const actionPlan = findings
    .filter((f) => f.priority > 0)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 6);
  const fixedOverride = Object.fromEntries(actionPlan.map((f) => [f.id, 1]));
  const potentialScore = overall(scoreCategories(findings, fixedOverride));

  const { $ } = ctx;
  const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  findings.sort((a, b) => {
    const s = { failed: 0, warning: 1, passed: 2, skipped: 3 };
    return s[a.status] - s[b.status] || severityOrder[a.severity] - severityOrder[b.severity] || b.priority - a.priority;
  });

  return {
    meta: {
      engine: 'Auralis Design Intelligence',
      version: config.version,
      auditedAt: new Date().toISOString(),
      url: ctx.url,
      hostname: ctx.hostname,
      title: $('head title').first().text().trim() || ctx.hostname,
      durationMs: Date.now() - startedAt,
      checks: findings.length,
    },
    score,
    grade: grade(score),
    verdict: verdict(score),
    potentialScore,
    summary: {
      passed: findings.filter((f) => f.status === 'passed').length,
      warnings: findings.filter((f) => f.status === 'warning').length,
      failed: findings.filter((f) => f.status === 'failed').length,
      skipped: findings.filter((f) => f.status === 'skipped').length,
    },
    categories,
    actionPlan,
    findings,
    designDna: {
      palette: ctx.palette.swatches,
      paletteSize: ctx.palette.core,
      fonts: ctx.fonts.slice(0, 6),
      technology: detectTechnology(ctx),
      stats: {
        responseMs: ctx.ttfbMs,
        htmlKb: Math.round(ctx.htmlBytes / 1024),
        words: ctx.wordCount,
        images: $('img').length,
        links: $('a[href]').length,
        scripts: $('script[src]').length,
        stylesheets: ctx.stylesheetCount,
        headings: $('h1, h2, h3, h4, h5, h6').length,
        ctas: ctx.ctas.length,
        redirects: ctx.redirects,
      },
    },
  };
}

/** Full audit of a live URL. */
export async function auditUrl(input) {
  const startedAt = Date.now();
  const url = normalizeUrl(input);
  const page = await fetchPage(url.href);
  const $ = cheerio.load(page.text);
  const sheets = await fetchStylesheets($, page.url);
  return analyze(buildContext(page, $, sheets), { startedAt });
}

/** Audit raw HTML (and optional CSS) without any network access. */
export function auditHtml(html, { url = 'https://example.com/', css = '', headers = {}, ttfbMs = 300 } = {}) {
  const page = { url, status: 200, headers, text: html, bytes: Buffer.byteLength(html), truncated: false, ttfbMs, totalMs: ttfbMs, redirects: 0 };
  const $ = cheerio.load(html);
  return analyze(buildContext(page, $, { css, files: [], discovered: 0 }));
}
