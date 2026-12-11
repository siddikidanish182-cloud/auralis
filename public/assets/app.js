/* ==========================================================================
   Auralis console — client application
   ========================================================================== */
(() => {
  'use strict';

  const CATEGORY_INFO = [
    ['First Impression', 'Headline, hero and call-to-action — what visitors judge in the first seconds.'],
    ['Visual Design', 'Typography, colour discipline, imagery and craft details.'],
    ['Layout & Mobile', 'Responsiveness, structure and layout stability.'],
    ['Content & Copy', 'Clarity, readability and persuasive flow.'],
    ['Trust & Credibility', 'Signals that a real, reliable business stands behind the site.'],
    ['Accessibility', 'Usable by everyone, on every device and assistive technology.'],
    ['Speed & Performance', 'How quickly the experience appears and responds.'],
    ['Search & Share Preview', 'How the brand appears on Google and in shared links.'],
  ];

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tone = (score) => (score == null ? 'var(--faint)' : score >= 78 ? 'var(--good)' : score >= 55 ? 'var(--warn)' : 'var(--bad)');

  const views = { idle: $('#view-idle'), loading: $('#view-loading'), report: $('#view-report') };
  const state = { report: null, status: 'all', category: 'all', lastUrl: '' };
  let loadingTimer = null;

  function show(name) {
    Object.entries(views).forEach(([key, el]) => { el.hidden = key !== name; });
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* ---------- Idle view ---------- */
  function renderMethod() {
    $('#method-grid').innerHTML = CATEGORY_INFO.map(([title, text], i) => `
      <article class="method-card">
        <span class="idx">${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(title)}</h3>
        <p>${esc(text)}</p>
      </article>`).join('');
  }

  /* ---------- Loading view ---------- */
  function startLoading(host) {
    $('#loading-host').textContent = host;
    const steps = $$('#loading-steps li');
    steps.forEach((li) => li.classList.remove('active', 'done'));
    let i = 0;
    steps[0].classList.add('active');
    clearInterval(loadingTimer);
    loadingTimer = setInterval(() => {
      if (i < steps.length - 1) {
        steps[i].classList.replace('active', 'done');
        i += 1;
        steps[i].classList.add('active');
      }
    }, 1400);
    show('loading');
  }
  function stopLoading() {
    clearInterval(loadingTimer);
    $$('#loading-steps li').forEach((li) => { li.classList.remove('active'); li.classList.add('done'); });
  }

  /* ---------- API ---------- */
  async function runAudit(url, { fresh = false } = {}) {
    state.lastUrl = url;
    let host = url;
    try { host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname; } catch { /* keep raw */ }
    startLoading(host);
    history.replaceState(null, '', `?url=${encodeURIComponent(url)}`);
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, fresh }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || `Audit failed (HTTP ${res.status}).`);
      stopLoading();
      await new Promise((r) => setTimeout(r, 350));
      state.report = data;
      state.status = 'all';
      state.category = 'all';
      renderReport();
    } catch (err) {
      stopLoading();
      renderError(err.message === 'Failed to fetch' ? 'Could not reach the Auralis server. Is it running?' : err.message);
    }
  }

  /* ---------- Error ---------- */
  function renderError(message) {
    views.report.innerHTML = `
      <div class="error-card">
        <div class="icon">!</div>
        <h2>We couldn't audit this site</h2>
        <p>${esc(message)}</p>
        <div class="actions" style="justify-content:center">
          <button class="btn" data-action="retry">Try again</button>
          <button class="btn btn-primary" data-action="new">Audit another site</button>
        </div>
      </div>`;
    show('report');
  }

  /* ---------- Report ---------- */
  function ring(score) {
    const r = 88;
    const c = 2 * Math.PI * r;
    return `
      <div class="ring">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle class="track" cx="100" cy="100" r="${r}" fill="none" stroke-width="12"/>
          <circle class="value" cx="100" cy="100" r="${r}" fill="none" stroke-width="12" stroke-linecap="round"
            stroke="${tone(score)}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${c * (1 - score / 100)}"/>
        </svg>
        <div class="ring-label"><span class="ring-score" data-count="${score}">0</span><span class="ring-sub">out of 100</span></div>
      </div>`;
  }

  function tags(f) {
    return `<div class="tags"><span class="tag ${esc(f.severity)}">${esc(f.severity)}</span><span class="tag effort">${esc(f.effortLabel)}</span><span class="tag">${esc(f.categoryLabel)}</span></div>`;
  }

  function renderReport() {
    const r = state.report;
    const d = r.designDna;
    const when = new Date(r.meta.auditedAt);
    const gain = Math.max(0, r.potentialScore - r.score);

    views.report.innerHTML = `
      <div class="print-brand"><span>Auralis · Website Design Intelligence</span><span>${esc(when.toLocaleString())}</span></div>

      <div class="report-head">
        <div class="site-id">
          <div class="site-avatar">${esc(((r.meta.title || r.meta.hostname || '?').match(/[A-Za-z]/) || ['?'])[0].toUpperCase())}</div>
          <div>
            <h1>${esc(r.meta.title)}</h1>
            <div class="site-meta">
              <a href="${esc(r.meta.url)}" target="_blank" rel="noopener noreferrer">${esc(r.meta.url)}</a>
              <span>${esc(when.toLocaleString())}</span>
              <span>${r.meta.checks} checks · ${(r.meta.durationMs / 1000).toFixed(1)}s</span>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" data-action="rerun">Re-run</button>
          <button class="btn btn-ghost" data-action="json">Download JSON</button>
          <button class="btn" data-action="print">Export PDF</button>
          <button class="btn btn-primary" data-action="new">New audit</button>
        </div>
      </div>

      <div class="overview">
        <div class="panel score-panel">
          <p class="panel-title">Design score</p>
          ${ring(r.score)}
          <p class="grade-badge">Grade <b>${esc(r.grade)}</b></p>
          ${gain ? `<p class="potential">▲ +${gain} points available from the top ${r.actionPlan.length} fixes</p>` : ''}
        </div>
        <div class="panel">
          <p class="panel-title">Executive summary</p>
          <p class="verdict">${esc(r.verdict)}</p>
          <div class="tally">
            <div class="ok"><b>${r.summary.passed}</b><span>Checks passed</span></div>
            <div class="wn"><b>${r.summary.warnings}</b><span>Need attention</span></div>
            <div class="bd"><b>${r.summary.failed}</b><span>Critical gaps</span></div>
          </div>
        </div>
      </div>

      <div class="cat-grid">
        ${r.categories.map((c) => `
          <button class="cat" data-cat="${esc(c.id)}" title="${esc(c.blurb)}">
            <div class="cat-top"><h3>${esc(c.label)}</h3><span class="cat-score" style="color:${tone(c.score)}">${c.score ?? '—'}</span></div>
            <div class="meter"><i style="background:${tone(c.score)}" data-width="${c.score ?? 0}"></i></div>
            <div class="cat-counts"><span class="p">${c.passed}</span><span class="w">${c.warnings}</span><span class="f">${c.failed}</span></div>
          </button>`).join('')}
      </div>

      <section class="block">
        <div class="block-head">
          <div><p class="eyebrow">Priority action plan</p><h2>Fix these first.</h2></div>
          <p class="sub">Ranked by business impact against implementation effort — the fastest route to a more attractive, higher-converting site.</p>
        </div>
        ${r.actionPlan.length ? `<div class="plan">${r.actionPlan.map((f) => `
          <article class="plan-item">
            ${tags(f)}
            <h3>${esc(f.title)}</h3>
            <p class="msg">${esc(f.message)}</p>
            <p class="fix"><b>How to fix →</b> ${esc(f.fix)}</p>
          </article>`).join('')}</div>` : '<p class="empty">Nothing urgent — this site is in excellent shape.</p>'}
      </section>

      <section class="block">
        <div class="block-head">
          <div><p class="eyebrow">Design DNA</p><h2>What the site is made of.</h2></div>
        </div>
        <div class="dna">
          <div class="panel">
            <p class="panel-title">Colour palette · ${d.paletteSize} core colours</p>
            ${d.palette.length ? `<div class="swatches">${d.palette.map((s) => `
              <div class="swatch"><i style="background:${esc(s.hex)}"></i><code>${esc(s.hex)}</code></div>`).join('')}</div>` : '<p class="empty">No colours detected.</p>'}
          </div>
          <div class="panel">
            <p class="panel-title">Typefaces</p>
            ${d.fonts.length ? `<div class="fonts-list">${d.fonts.map((f) => `<div class="font-row"><b>${esc(f.name)}</b><span>${f.count} rule${f.count === 1 ? '' : 's'}</span></div>`).join('')}</div>` : '<p class="empty">Could not determine fonts.</p>'}
            <p class="panel-title" style="margin-top:24px">Built with</p>
            ${d.technology.length ? `<div class="chips">${d.technology.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : '<p class="empty">No known platform detected.</p>'}
          </div>
        </div>
        <div class="stats">
          ${[
            [`${d.stats.responseMs ?? '—'}ms`, 'Server response'],
            [`${d.stats.htmlKb} KB`, 'HTML size'],
            [d.stats.words, 'Words'],
            [d.stats.images, 'Images'],
            [d.stats.ctas, 'Calls-to-action'],
            [d.stats.headings, 'Headings'],
            [d.stats.links, 'Links'],
            [d.stats.scripts, 'Scripts'],
            [d.stats.stylesheets, 'Stylesheets'],
            [d.stats.redirects, 'Redirects'],
          ].map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}
        </div>
      </section>

      <section class="block" id="all-findings">
        <div class="block-head">
          <div><p class="eyebrow">Full audit</p><h2>Every checkpoint, explained.</h2></div>
          <div class="filters">
            <div class="seg" role="group" aria-label="Filter by status" id="status-filter"></div>
            <select class="select" id="cat-filter" aria-label="Filter by category">
              <option value="all">All categories</option>
              ${r.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="findings" id="findings"></div>
      </section>`;

    show('report');
    renderFindings();

    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.ring .value', views.report).forEach((el) => { el.style.strokeDashoffset = el.dataset.target; });
      $$('.meter i', views.report).forEach((el) => { el.style.width = `${el.dataset.width}%`; });
      $$('[data-count]', views.report).forEach(countUp);
    }));
  }

  function countUp(el) {
    const target = Number(el.dataset.count);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 1300);
      el.textContent = Math.round(target * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderFindings() {
    const all = state.report.findings;
    const inCat = all.filter((f) => state.category === 'all' || f.category === state.category);
    const counts = {
      all: inCat.length,
      failed: inCat.filter((f) => f.status === 'failed').length,
      warning: inCat.filter((f) => f.status === 'warning').length,
      passed: inCat.filter((f) => f.status === 'passed').length,
    };
    $('#status-filter').innerHTML = [['all', 'All'], ['failed', 'Failed'], ['warning', 'Warnings'], ['passed', 'Passed']]
      .map(([k, label]) => `<button type="button" data-status="${k}" aria-pressed="${state.status === k}">${label}<span class="n">${counts[k]}</span></button>`).join('');
    $('#cat-filter').value = state.category;

    const list = inCat.filter((f) => state.status === 'all' || f.status === state.status);
    $('#findings').innerHTML = list.length ? list.map((f) => `
      <details class="finding">
        <summary>
          <span class="status-dot ${esc(f.status)}" title="${esc(f.status)}"></span>
          <div><div class="f-title">${esc(f.title)}</div><div class="f-msg">${esc(f.message)}</div></div>
          <div class="f-right">
            <span class="tag ${f.status === 'passed' ? '' : esc(f.severity)}">${f.status === 'passed' ? 'Passed' : f.status === 'skipped' ? 'N/A' : esc(f.severity)}</span>
            <svg class="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="m6 8 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
          </div>
        </summary>
        <div class="f-body">
          <div><h4>Why it matters</h4><p>${esc(f.why)}</p></div>
          <div><h4>Recommendation</h4><p>${esc(f.fix)}</p></div>
          ${f.evidence?.length ? `<div class="evidence">${f.evidence.map((e) => `<code>${esc(e)}</code>`).join('')}</div>` : ''}
        </div>
      </details>`).join('') : '<p class="empty">No checks match this filter.</p>';
  }

  function download() {
    const r = state.report;
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `auralis-${(r.meta.hostname || 'report').replace(/[^\w.-]/g, '')}-${r.meta.auditedAt.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Report downloaded');
  }

  /* ---------- Events ---------- */
  $('#audit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('#url-input').value.trim();
    const err = $('#form-error');
    if (!value || !/\./.test(value)) {
      err.textContent = 'Please enter a valid website address, e.g. yourcompany.com';
      err.hidden = false;
      $('#url-input').focus();
      return;
    }
    err.hidden = true;
    runAudit(value);
  });

  views.report.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    const statusBtn = e.target.closest('[data-status]');
    const catBtn = e.target.closest('.cat[data-cat]');
    if (action === 'new') {
      history.replaceState(null, '', '/');
      show('idle');
      $('#url-input').focus();
    } else if (action === 'retry') runAudit(state.lastUrl);
    else if (action === 'rerun') runAudit(state.lastUrl, { fresh: true });
    else if (action === 'json') download();
    else if (action === 'print') window.print();
    else if (statusBtn) { state.status = statusBtn.dataset.status; renderFindings(); }
    else if (catBtn) {
      state.category = catBtn.dataset.cat;
      state.status = 'all';
      renderFindings();
      $('#all-findings').scrollIntoView({ behavior: 'smooth' });
    }
  });

  views.report.addEventListener('change', (e) => {
    if (e.target.id === 'cat-filter') { state.category = e.target.value; renderFindings(); }
  });

  window.addEventListener('beforeprint', () => $$('.finding').forEach((d) => { d.dataset.wasOpen = d.open; d.open = true; }));
  window.addEventListener('afterprint', () => $$('.finding').forEach((d) => { d.open = d.dataset.wasOpen === 'true'; }));

  /* ---------- Boot ---------- */
  $('#year').textContent = new Date().getFullYear();
  renderMethod();
  const preset = new URLSearchParams(location.search).get('url');
  if (preset) {
    $('#url-input').value = preset.replace(/^https?:\/\//, '');
    runAudit(preset);
  }
})();
