// 切り取り(Ctrl+X)には見出しを入れない・HTML は書く / 1 セルのコピー
const { open } = require('./lib.cjs');
const readClip = (page) => page.evaluate(async () => { const out = {}; for (const it of await navigator.clipboard.read()) for (const t of it.types) out[t] = await (await it.getType(t)).text(); return out; });
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('main .ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+Home'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+x');
  await page.waitForTimeout(300);
  let c = await readClip(page);
  console.log('切り取り:', JSON.stringify(c['text/plain']), 'html の th:', (c['text/html'] || '').includes('<th'), 'html あり:', !!c['text/html']);
  // 1 セル(範囲なし)のコピー
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  c = await readClip(page);
  console.log('1 セル:', JSON.stringify(c['text/plain']), (c['text/html'] || '').replace(/style="[^"]*"/g, '').slice(0, 200));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
