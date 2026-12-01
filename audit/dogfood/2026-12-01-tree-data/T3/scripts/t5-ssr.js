// SSR HTML vs hydrated DOM (open state from server prefs, indentation), hydration warnings.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const out = [];
  // 1) default state SSR
  const parseSsr = (html) => {
    const rows = [];
    const re = /<div([^>]*?)class="ssg-body-row[^"]*"([^>]*)>/g;
    let m;
    while ((m = re.exec(html))) {
      const attrs = m[1] + m[2];
      const g = (n) => (attrs.match(new RegExp(`${n}="([^"]*)"`)) || [])[1] ?? null;
      rows.push({ pane: g('data-pane'), key: g('data-row-key'), index: g('data-row-index'), level: g('aria-level'), expanded: g('aria-expanded'), pos: g('aria-posinset'), size: g('aria-setsize') });
    }
    const toggles = [...html.matchAll(/<button[^>]*class="ssg-tree-toggle"[^>]*>/g)].map((x) => x[0]);
    const indents = [...html.matchAll(/class="ssg-tree-indent" style="([^"]*)"/g)].map((x) => x[1]);
    const role = (html.match(/role="(treegrid|grid)"/) || [])[1];
    return { rows, toggles, indents, role };
  };
  const ssr1 = parseSsr(await (await fetch(`${L.BASE}/wbs`)).text());
  out.push(`SSR default: role=${ssr1.role} rows=${ssr1.rows.length} panes=${[...new Set(ssr1.rows.map((r) => r.pane))]} toggles=${ssr1.toggles.length} indents=${ssr1.indents.length}`);
  out.push(`  first rows: ${ssr1.rows.filter((r) => r.pane === 'left').slice(0, 4).map((r) => `${r.key} L${r.level} exp=${r.expanded} ${r.pos}/${r.size}`).join(' | ')}`);
  out.push(`  sample toggle: ${ssr1.toggles[1]}`);
  out.push(`  sample indent: ${ssr1.indents[0]}`);

  const { browser, page, logs } = await L.launch();
  await L.openWbs(page);
  const dom1 = await L.readDom(page);
  const ssrLeft = ssr1.rows.filter((r) => r.pane === 'left');
  let diff = 0;
  for (const s of ssrLeft) {
    const d = dom1.find((x) => String(x.index) === s.index);
    if (!d || d.key !== s.key || d.level !== s.level || d.expanded !== s.expanded) { diff++; if (diff < 4) out.push(`  diff: ssr ${JSON.stringify(s)} dom ${JSON.stringify(d && { key: d.key, level: d.level, expanded: d.expanded })}`); }
  }
  out.push(`  SSR vs hydrated (default state): ${diff} diffs over ${ssrLeft.length} rows`);

  // 2) Non-default state saved on server -> SSR uses initialState
  await page.evaluate(() => { window.__wbsGrid.setTreeRowOpen('T-0002', true); window.__wbsGrid.setTreeRowOpen('T-0003', true); window.__wbsGrid.setTreeRowOpen('T-0001', false); window.__wbsGrid.setTreeRowOpen('T-0025', true); });
  await page.waitForTimeout(1000);
  const st = await L.gridState(page);
  const ssr2 = parseSsr(await (await fetch(`${L.BASE}/wbs`)).text());
  const ssrLeft2 = ssr2.rows.filter((r) => r.pane === 'left');
  out.push(`SSR with saved prefs: rows(left)=${ssrLeft2.length} first: ${ssrLeft2.slice(0, 5).map((r) => `${r.key} L${r.level} exp=${r.expanded}`).join(' | ')}`);
  logs.length = 0;
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(800);
  const dom2 = await L.readDom(page);
  diff = 0;
  for (const s of ssrLeft2) {
    const d = dom2.find((x) => String(x.index) === s.index);
    if (!d || d.key !== s.key || d.level !== s.level || d.expanded !== s.expanded) { diff++; if (diff < 4) out.push(`  diff: ssr ${JSON.stringify(s)} dom ${JSON.stringify(d && { key: d.key, level: d.level, expanded: d.expanded })}`); }
  }
  out.push(`  SSR vs hydrated (saved state): ${diff} diffs over ${ssrLeft2.length} rows; closed matches state=${JSON.stringify((await L.gridState(page)).closedTreeRows.sort()) === JSON.stringify(st.closedTreeRows.sort())}`);
  out.push(`  console after reload: ${logs.length ? logs.join(' / ') : '(none)'}`);

  // 3) Check what the HTML looks like with JS disabled (screenshot)
  const ctx2 = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1400, height: 900 } });
  const p2 = await ctx2.newPage();
  await p2.goto(`${L.BASE}/wbs`, { waitUntil: 'load' });
  await p2.waitForTimeout(500);
  await p2.screenshot({ path: 'shots/t5-ssr-nojs.png' });
  await ctx2.close();

  // 4) Hydration with a slow CPU: capture a frame right after load
  const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p3 = await ctx3.newPage();
  const l3 = [];
  p3.on('console', (m) => { if (!m.text().includes('DevTools') && !m.text().includes('HMR')) l3.push(`[${m.type()}] ${m.text()}`); });
  const cdp = await ctx3.newCDPSession(p3);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await p3.goto(`${L.BASE}/wbs`, { waitUntil: 'commit' });
  await p3.waitForSelector('.ssg-body-row');
  await p3.screenshot({ path: 'shots/t5-early-frame.png' });
  await p3.waitForSelector('.ssg-tree-cell');
  await p3.waitForTimeout(1500);
  await p3.screenshot({ path: 'shots/t5-after-hydration.png' });
  out.push(`throttled load console: ${l3.length ? l3.join(' / ') : '(none)'}`);
  await ctx3.close();

  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
