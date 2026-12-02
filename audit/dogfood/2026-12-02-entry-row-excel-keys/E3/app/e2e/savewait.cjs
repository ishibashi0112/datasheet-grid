// 保存を待つ間に入力行で足した行が、保存の後に「追加」に残るか
const { open, sleep, frames, changes } = require('./lib.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5643/?rows=2000';
  const mode = process.argv[3] || 'normal';
  const { browser, page, logs } = await open(base);
  const settle = async () => { await frames(page, 3); await sleep(150); };
  const st = async (label) => {
    const s = await page.evaluate(() => ({ len: window.__e3.rows().length, last: window.__e3.rows().slice(-3).map((r) => r.code) }));
    const c = await changes(page);
    console.log(label, await page.getByTestId('message').textContent(), JSON.stringify(s), JSON.stringify({ added: c.added.map((a) => a.code), rows: c.rows.length, removed: c.removed.length }));
  };
  await page.evaluate(() => { window.__e3.server.delayMs = 3000; });
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('A-1'); await page.keyboard.press('Enter'); await settle();
  await st('A を足した');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await sleep(50);
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('B-1'); await page.keyboard.press('Enter'); await settle();
  await st('待つ間に B を足した');
  await sleep(3500);
  console.log(await page.getByTestId('message').textContent());
  await st('保存の後');
  console.log('server has B?', await page.evaluate(() => [...window.__e3.server.fetchAll ? [] : []].length));
  await browser.close();
})();
