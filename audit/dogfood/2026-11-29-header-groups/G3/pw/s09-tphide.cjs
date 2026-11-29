const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 800 } });
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] x=${x.x} w=${x.w} y=${x.y} h=${x.h}`).join(' | '));
    const toggles = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] .ssg-chooser-toggle')].map((b) => `${b.textContent.trim()}:${b.getAttribute('aria-pressed')}`).join(' '));
    console.log('   panel:', toggles);
  };
  const toggle = async (text, group = false) => {
    const handles = await page.$$(`[role="dialog"] .ssg-chooser-toggle`);
    for (const h of handles) {
      const t = (await h.textContent()).trim();
      const isGroup = await h.evaluate((e) => !!e.getAttribute('data-ssg-tooltip'));
      if (t === text && isGroup === group) {
        await h.click();
        await page.waitForTimeout(400);
        return true;
      }
    }
    console.log('not found', text);
    return false;
  };
  await L.openToolPanelColumns(page);
  await toggle('担当者'); await dump('担当者を隠す:');
  await toggle('電話'); await dump('電話も隠す:');
  await L.shot(page, '09-contactinfo-empty');
  await toggle('連絡先', true); await dump('連絡先のグループを押す:');
  await toggle('配送', true); await dump('配送のグループを押す:');
  await L.shot(page, '09-shipping-hidden');
  await toggle('配送', true); await dump('配送のグループをもう一度:');
  await toggle('顧客', true); await dump('顧客のグループを押す:');
  await toggle('金額', true); await toggle('顧客', true); await toggle('配送', true); await dump('全部のグループを隠す:');
  await toggle('受注番号'); await toggle('メモ'); await dump('受注番号とメモも隠す:');
  await L.shot(page, '09-all-hidden');
  await page.click('[role="dialog"] .ssg-chooser-master-btn'); await page.waitForTimeout(400); await dump('マスター1:');
  await page.click('[role="dialog"] .ssg-chooser-master-btn'); await page.waitForTimeout(400); await dump('マスター2:');
  await L.shot(page, '09-master');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
