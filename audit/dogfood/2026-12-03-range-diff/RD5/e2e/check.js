window.__check = function (decos) {
  const app = window.__app;
  const fmt = (v) => (v === null || v === undefined ? '' : String(v));
  const base = new Map(app.baseline().map((r) => [String(r.id), r]));
  const curArr = app.rawRows();
  const cur = new Map(curArr.map((r) => [String(r.id), r]));
  const issues = [];
  let rowsChecked = 0, cellsChecked = 0, removedSeen = 0, addedSeen = 0, unsavedSeen = 0;
  const leftRows = [];
  for (const rowEl of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
    const key = rowEl.getAttribute('data-row-key');
    const pane = rowEl.getAttribute('data-pane');
    const removed = rowEl.classList.contains('ssg-body-row--removed');
    const added = rowEl.classList.contains('ssg-body-row--added');
    const inBase = base.has(key), inCur = cur.has(key);
    rowsChecked++;
    if (rowEl.classList.contains('ssg-body-row--change-target') && (!removed || (window.__lastTarget && window.__lastTarget !== key))) issues.push(`change-target on ${key} removed=${removed} last=${window.__lastTarget}`);
    if (removed) { removedSeen++; if (inCur || !inBase) issues.push(`removed-class but key ${key} inCur=${inCur} inBase=${inBase}`); }
    else if (!inCur) issues.push(`row ${key} rendered (not removed) but not in current rows`);
    if (added) addedSeen++;
    if (!removed && added !== (inCur && !inBase)) issues.push(`row ${key} added-class=${added} expected=${inCur && !inBase}`);
    const src = removed ? base.get(key) : cur.get(key);
    for (const cell of rowEl.querySelectorAll('[data-ssg-col-key]')) {
      const col = cell.getAttribute('data-ssg-col-key');
      const valEl = cell.querySelector('.ssg-cell-value');
      if (!valEl || !src) continue;
      cellsChecked++;
      // showOriginal のときは前の値が .ssg-diff-original に入る
      const orig = cell.querySelector('.ssg-diff-original');
      let text = valEl.textContent;
      if (orig && valEl.contains(orig)) text = text.replace(orig.textContent, '');
      if (text !== fmt(src[col])) issues.push(`cell ${key}/${col} text="${text}" expected="${fmt(src[col])}"${removed ? ' (removed row)' : ''}`);
      const unsaved = cell.classList.contains('ssg-body-cell--unsaved');
      if (orig && !unsaved) issues.push(`cell ${key}/${col} has stale original "${orig.textContent}"`);
      if (orig && unsaved && base.get(key) && orig.textContent !== fmt(base.get(key)[col])) issues.push(`cell ${key}/${col} original "${orig.textContent}" != base "${fmt(base.get(key)[col])}"`);
      if (window.__expectOrig && unsaved && !orig && !removed) issues.push(`cell ${key}/${col} missing original`);
      if (unsaved) unsavedSeen++;
      if (!removed) {
        const b = base.get(key);
        const exp = !!(b && cur.has(key) && !Object.is(b[col], cur.get(key)[col]));
        if (unsaved !== exp) issues.push(`cell ${key}/${col} unsaved=${unsaved} expected=${exp} (cur="${fmt(cur.get(key)?.[col])}" base="${fmt(b?.[col])}")`);
        if (!exp && (cell.getAttribute('aria-description') || '').includes('変更(前')) issues.push(`cell ${key}/${col} stale desc "${cell.getAttribute('aria-description')}"`);
        if (exp) {
          const desc = cell.getAttribute('aria-description') || '';
          if (!desc.includes(`前: ${fmt(b[col]) || '(空)'}`) && !desc.includes(`前: ${fmt(b[col])}`)) issues.push(`cell ${key}/${col} desc="${desc}" base="${fmt(b[col])}"`);
        }
      } else if (unsaved) issues.push(`removed row ${key} cell ${col} has unsaved class`);
    }
    if (pane === 'left') leftRows.push({ idx: +rowEl.getAttribute('data-row-index'), removed, num: rowEl.querySelector('.ssg-row-header-cell')?.textContent, key });
  }
  // 行番号の連続
  leftRows.sort((a, b) => a.idx - b.idx);
  let prevNum = null, prevIdx = null;
  for (const r of leftRows) {
    if (r.removed) { if (r.num !== '−削除した行') issues.push(`removed row ${r.key} header "${r.num}"`); continue; }
    const n = Number(r.num);
    if (prevNum !== null && r.idx === prevIdx + 1 && n !== prevNum + 1) issues.push(`row number jump at ${r.key}: ${prevNum} -> ${n}`);
    prevNum = n; prevIdx = r.idx;
    // 間に削除の行があった場合も +1
  }
  // 範囲の飾りの位置
  const decoResults = [];
  if (decos) {
    for (const d of decos) {
      const els = [...document.querySelectorAll(`[data-ssg-range-decoration="${CSS.escape(d.id)}"]`)];
      const byPane = new Map();
      for (const el of els) { const cp = document.querySelector('.ssg-center-pane').getBoundingClientRect(); const er = el.getBoundingClientRect(); const pane = el.closest('.ssg-center-pane') ? 'center' : er.left < cp.left + 1 ? 'left' : 'right'; if (!byPane.has(pane)) byPane.set(pane, []); byPane.get(pane).push(el.getBoundingClientRect()); }
      // 期待: 描かれているセル
      const cellsByPane = new Map();
      const keysByPane = new Map();
      for (const rowEl of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
        if (!d.rowKeys.map(String).includes(rowEl.getAttribute('data-row-key'))) continue;
        if (rowEl.classList.contains('ssg-body-row--removed')) continue;
        const pane = rowEl.getAttribute('data-pane');
        if (!keysByPane.has(pane)) keysByPane.set(pane, new Set());
        keysByPane.get(pane).add(rowEl.getAttribute('data-row-key'));
        for (const c of rowEl.querySelectorAll('[data-ssg-col-key]')) {
          if (!d.columnKeys.includes(c.getAttribute('data-ssg-col-key'))) continue;
          if (!cellsByPane.has(pane)) cellsByPane.set(pane, []);
          cellsByPane.get(pane).push(c.getBoundingClientRect());
        }
      }
      const union = (rs) => rs.reduce((u, r) => ({ l: Math.min(u.l, r.left), t: Math.min(u.t, r.top), r: Math.max(u.r, r.right), b: Math.max(u.b, r.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
      const res = { id: d.id, panes: {} };
      for (const [pane, rs] of cellsByPane) {
        const e = union(rs);
        const got = byPane.get(pane);
        if (!got) { res.panes[pane] = { expected: e, got: null }; issues.push(`deco ${d.id} missing in pane ${pane}`); continue; }
        const g = union(got);
        const want = d.rowKeys.filter((k) => cur.has(String(k))).length;
        const partial = (keysByPane.get(pane)?.size ?? 0) < want;
        const diff = partial ? Math.max(Math.abs(g.l - e.l), Math.abs(g.r - e.r)) : Math.max(Math.abs(g.l - e.l), Math.abs(g.t - e.t), Math.abs(g.r - e.r), Math.abs(g.b - e.b));
        res.panes[pane] = { diff: Math.round(diff * 10) / 10, partial, e, g };
        if (diff > 2.5) issues.push(`deco ${d.id} pane ${pane} off by ${diff.toFixed(1)}px expected ${JSON.stringify(e)} got ${JSON.stringify(g)}`);
      }
      for (const [pane] of byPane) if (!cellsByPane.has(pane)) { const g = union(byPane.get(pane)); /* 見えていない行の分は許す */ res.panes[pane] = { onlyDeco: g }; }
      decoResults.push(res);
    }
  }
  return { issues, rowsChecked, cellsChecked, removedSeen, addedSeen, unsavedSeen, decoResults };
};
