const { chromium } = require('playwright');
const G = '[aria-label="小さな表"]';
const label = process.argv[2] || '';
const cases = {
  'F2 セル編集 → Esc': async (page, cell) => { await page.mouse.click(cell.x + 20, cell.y + 10); await page.keyboard.press('F2'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); },
  '範囲を選んで Esc': async (page, cell) => { await page.mouse.click(cell.x + 20, cell.y + 10); await page.keyboard.down('Shift'); await page.mouse.click(cell.x + 150, cell.y + 80); await page.keyboard.up('Shift'); await page.keyboard.press('Escape'); },
  '右クリックのメニュー → Esc': async (page, cell) => { await page.mouse.click(cell.x + 20, cell.y + 10, { button: 'right' }); await page.waitForTimeout(200); await page.keyboard.press('Escape'); },
  'Shift+F10 → Esc': async (page, cell) => { await page.mouse.click(cell.x + 20, cell.y + 10); await page.keyboard.press('Shift+F10'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); },
  'Shift+F2 メモ → Esc': async (page, cell) => { await page.mouse.click(cell.x + 20, cell.y + 10); await page.keyboard.press('Shift+F2'); await page.waitForTimeout(300); if (!(await page.evaluate(() => !!document.querySelector('.ssg-note-editor')))) console.log('  (メモの画面が開かない)'); await page.keyboard.press('Escape'); },
};
(async () => {
  const query = process.argv[3] || '';
  for (const [name, fn] of Object.entries(cases)) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const msgs = [];
    page.on('pageerror', (e) => msgs.push(e.message));
    await page.goto('http://localhost:5781/' + query);
    await page.getByRole('button', { name: '開く' }).click();
    await page.waitForSelector(`${G} [data-row-key="r1"]`, { timeout: 5000 });
    await page.waitForTimeout(600);
    const cell = await page.locator(`${G} [data-row-key="r2"] [role="gridcell"]`).first().boundingBox();
    await fn(page, cell);
    await page.waitForTimeout(800);
    const modal = await page.evaluate(() => !!document.querySelector('.mantine-Modal-content'));
    console.log(label, query || '(行はすぐ)', name, '→ ダイアログが残る:', modal, msgs.join(' '));
    await browser.close();
  }
})();
