// Is the trailing-text tolerance from the date editor's reader (1.11) or new? Compare candidate and public 1.16.0 core.
const today = new Date(2026, 11, 7);
const inputs = ['12/1-12/31', '2026/12/1-2026/12/31', '12/1/2026xyz', '12.1-12.31', 'Dec 1', 'Dec 2026'];
for (const [label, base] of [['candidate', '/tmp/dogfood-hf/HF2/node_modules/@ishibashi0112/spreadsheet-grid-core/dist'], ['public 1.16.0', '/tmp/dogfood-hf/HF2/v116/node_modules/@ishibashi0112/spreadsheet-grid-core/dist']]) {
  const m = await import(base + '/logic/dateTimeEditor.js');
  const fn = m.readTypedDate;
  console.log(label, 'readTypedDate:', typeof fn);
  for (const s of inputs) {
    let r; try { r = fn(s, today); } catch (e) { r = 'throws ' + e.message; }
    console.log('  ', s.padEnd(22), JSON.stringify(r));
  }
  if (label === 'candidate') {
    const h = await import(base + '/logic/headerFilter.js');
    for (const s of inputs) console.log('   parseHeaderDateExpression', s.padEnd(22), JSON.stringify(h.parseHeaderDateExpression(s, today)));
  }
}
