// 自分の控え: rows と baseline を自分で比べ、getChanges() と照らし合わせる
window.__mydiff = function () {
  const app = window.__app;
  const cols = ['id', 'date', 'slot', 'staff', 'store', 'role', 'memo'];
  const base = app.baseline(); const rows = app.rawRows();
  const bm = new Map(base.map((r) => [r.id, r])); const cm = new Map(rows.map((r) => [r.id, r]));
  const changed = []; let cells = 0;
  for (const r of rows) { const b = bm.get(r.id); if (!b) continue; const ks = cols.filter((c) => !Object.is(b[c], r[c])); if (ks.length) { changed.push({ k: r.id, cols: ks }); cells += ks.length; } }
  const added = rows.filter((r) => !bm.has(r.id)).map((r) => r.id);
  const removed = base.filter((r) => !cm.has(r.id)).map((r) => r.id);
  const g = app.grid.getChanges();
  const gRows = g.rows.map((x) => ({ k: x.rowKey, cols: [...x.columnKeys].sort(), rowOk: cols.every((c) => Object.is(x.row[c], cm.get(x.rowKey)?.[c])), origOk: cols.every((c) => Object.is(x.original[c], bm.get(x.rowKey)?.[c])) }));
  const problems = [];
  const sortK = (a) => [...a].sort();
  if (JSON.stringify(sortK(changed.map((c) => c.k + ':' + sortK(c.cols).join(',')))) !== JSON.stringify(sortK(gRows.map((c) => c.k + ':' + c.cols.join(','))))) problems.push('rows differ');
  if (gRows.some((r) => !r.rowOk)) problems.push('row value mismatch');
  if (gRows.some((r) => !r.origOk)) problems.push('original mismatch');
  if (g.cellCount !== cells) problems.push(`cellCount ${g.cellCount} vs ${cells}`);
  if (g.rowCount !== changed.length) problems.push(`rowCount ${g.rowCount} vs ${changed.length}`);
  if (JSON.stringify(sortK(g.added?.map((a) => a.rowKey) ?? [])) !== JSON.stringify(sortK(added))) problems.push(`added ${g.added?.length} vs ${added.length}`);
  if (JSON.stringify(sortK(g.removed?.map((a) => a.rowKey) ?? [])) !== JSON.stringify(sortK(removed))) problems.push(`removed ${g.removed?.length} vs ${removed.length}`);
  if ((g.removed ?? []).some((x) => cols.some((c) => !Object.is(x.row[c], bm.get(x.rowKey)?.[c])))) problems.push('removed row value != baseline');
  const s = app.summary();
  if (s && (s.cellCount !== cells || s.addedCount !== added.length || s.removedCount !== removed.length)) problems.push(`summary ${JSON.stringify(s)} vs cells ${cells} added ${added.length} removed ${removed.length}`);
  const bar = document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '';
  const expBar = `追加 ${added.length} 行・削除 ${removed.length} 行・変更 ${cells} セル(${changed.length} 行)`;
  if (bar && bar !== expBar) problems.push(`bar "${bar}" vs "${expBar}"`);
  return { problems, cells, rows: changed.length, added: added.length, removed: removed.length, bar, rowCount: rows.length };
};
