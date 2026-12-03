// 並べ替え中 / 絞り込み中に 1 件ずつ置換(置換すると行が動く・消える)
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/?rows=2000';
const mode = process.argv[3] ?? 'sort';
const N = 8;
(async () => {
  const { browser, page, logs } = await L.open(url);
  if (mode === 'sort') await L.sortBy(page, 'メーカー', 'asc');
  if (mode === 'filter') { await page.locator('.ssg-bar--top input').click(); await page.keyboard.type('(株)'); await page.waitForTimeout(800); }
  if (mode === 'self') {}
  const q = mode === 'self' ? '株' : '(株)';
  const rep = mode === 'self' ? '株式会社株' : '株式会社';
  await L.openReplace(page, q, rep, '[role=row] [data-ssg-col-key="name"]');
  const info = () => page.evaluate(() => {
    const bb = document.querySelector('.ssg-bar--bottom')?.textContent ?? '';
    const cur = document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key');
    return { count: document.querySelector('.ssg-find-bar-count')?.textContent, msg: document.querySelector('.ssg-find-bar-message')?.textContent, active: bb.match(/セル (\S+?)範囲/)?.[1], curKey: cur, top: document.querySelector('.ssg-bar--top')?.textContent.match(/行 \d+/)?.[0] };
  });
  console.log('start', JSON.stringify(await info()));
  const seen = [];
  for (let i = 0; i < N; i++) {
    const before = await L.diffRows(page);
    await page.keyboard.press('Enter'); // 置換後の欄の Enter = 置換
    await page.waitForTimeout(250);
    const after = await L.diffRows(page);
    const newCells = after.cells.filter((c) => !before.cells.some((b) => b.id === c.id && b.k === c.k && b.to === c.to));
    const inf = await info();
    seen.push(...newCells.map((c) => c.id));
    console.log(`#${i + 1}`, JSON.stringify(inf), 'wrote', newCells.map((c) => `${c.id}.${c.k}=${c.to}`).join(','));
  }
  const dup = seen.filter((x, i) => seen.indexOf(x) !== i);
  console.log('total changed', (await L.diffRows(page)).n, 'dup writes', dup);
  await L.shot(page, `19-next-${mode}`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
