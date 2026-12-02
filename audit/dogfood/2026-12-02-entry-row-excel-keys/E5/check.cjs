// 描かれている行の印と中身が、行のデータと合っているかを調べる(ページの中で)
module.exports.checkRendered = (page) => page.evaluate(() => {
  const grid = window.__e5.grid();
  const c = grid.getChanges();
  const added = new Set((c.added || []).map((a) => String(a.rowKey)));
  const unsavedRows = new Set(c.rows.map((r) => String(r.rowKey)));
  const byKey = new Map(window.__e5.rows().map((r) => [String(r.id), r]));
  const total = window.__e5.rows().length;
  const problems = [];
  let checked = 0;
  for (const row of document.querySelectorAll('.ssg-body-row')) {
    const key = row.getAttribute('data-row-key');
    const pane = row.getAttribute('data-pane');
    const idx = Number(row.getAttribute('data-row-index'));
    const isNew = row.classList.contains('ssg-body-row--new');
    const newAttr = row.getAttribute('data-ssg-new-row');
    const isAdded = row.classList.contains('ssg-body-row--added');
    const hdr = row.querySelector('.ssg-row-header-cell');
    if (row.closest('.ssg-total-row') || row.classList.contains('ssg-total-row')) continue;
    checked++;
    if (isNew !== !!newAttr) problems.push(`${key}/${pane}: --new=${isNew} attr=${newAttr}`);
    if (isNew && idx !== total) problems.push(`${key}/${pane}: new row at index ${idx} (rows ${total})`);
    if (!isNew && byKey.has(key) === false) problems.push(`${key}/${pane}: key not in rows`);
    if (isAdded !== added.has(key)) problems.push(`${key}/${pane}: --added=${isAdded} expected ${added.has(key)}`);
    if (hdr) {
      const hAdded = hdr.classList.contains('ssg-row-header-cell--added');
      const hNew = hdr.classList.contains('ssg-row-header-cell--new');
      const hUnsaved = hdr.classList.contains('ssg-row-header-cell--unsaved');
      if (hAdded !== added.has(key) && !isNew) problems.push(`${key}: header --added=${hAdded} expected ${added.has(key)}`);
      if (hNew !== isNew) problems.push(`${key}: header --new=${hNew} row new=${isNew}`);
      if (!isNew && hUnsaved !== unsavedRows.has(key)) problems.push(`${key}: header --unsaved=${hUnsaved} expected ${unsavedRows.has(key)}`);
      const txt = hdr.textContent.trim();
      if (isNew && !(txt === '＊' || txt === '✎')) problems.push(`${key}: new row header text "${txt}"`);
      if (!isNew && (txt === '＊' || txt === '✎')) problems.push(`${key}: data row header text "${txt}"`);
    }
    // 中身: 品番 / 品名
    for (const col of ['code', 'name', 'qty']) {
      const cell = row.querySelector(`[data-ssg-col-key="${col}"]`);
      if (!cell) continue;
      if (isNew) continue;
      const data = byKey.get(key);
      if (!data) continue;
      const shown = cell.textContent.trim();
      const expect = col === 'qty' ? (data.qty == null ? '' : data.qty.toLocaleString('ja-JP')) : String(data[col] ?? '');
      if (shown !== expect) problems.push(`${key}/${col}: shown "${shown}" expected "${expect}"`);
    }
  }
  return { checked, problems: problems.slice(0, 20), problemCount: problems.length };
});
