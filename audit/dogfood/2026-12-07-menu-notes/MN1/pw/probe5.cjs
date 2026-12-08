const { open, rightClick, menuItems, click } = require('./common.cjs');
const G = '[aria-label="発注先"]';
const cases = {
  '1 右クリックのメニュー → Esc': async (page) => { await rightClick(page, 'sup-2', 'contact', G); await page.keyboard.press('Escape'); },
  '2 右クリック → ↓ → Esc': async (page) => { await rightClick(page, 'sup-2', 'contact', G); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); },
  '3 Shift+F10 → Esc': async (page) => { await click(page, 'sup-1', 'name', {}, G); await page.keyboard.press('Shift+F10'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); },
  '4 Shift+F2 メモ → Esc': async (page) => { await click(page, 'sup-1', 'name', {}, G); await page.keyboard.press('Shift+F2'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); },
  '5 右クリック→メモを編集 → Esc': async (page) => { await rightClick(page, 'sup-2', 'contact', G); await page.getByRole('menuitem', { name: 'メモを編集' }).click(); await page.waitForTimeout(300); await page.keyboard.press('Escape'); },
  '6 F2 セル編集 → Esc': async (page) => { await click(page, 'sup-1', 'name', {}, G); await page.keyboard.press('F2'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); },
  '7 範囲を選んで Esc': async (page) => { await click(page, 'sup-1', 'name', {}, G); await click(page, 'sup-3', 'phone', { shift: true }, G); await page.keyboard.press('Escape'); },
};
(async () => {
  for (const [name, fn] of Object.entries(cases)) {
    for (let round = 0; round < 2; round++) {
      const { browser, page } = await open();
      await page.getByRole('button', { name: '発注先', exact: true }).click();
      await page.waitForSelector(`${G} [data-row-key="sup-1"]`, { timeout: 5000 });
      await page.waitForTimeout(700 + round * 1500);
      await fn(page);
      await page.waitForTimeout(800);
      const st = await page.evaluate(() => ({ modal: !!document.querySelector('.mantine-Modal-content'), menu: !!document.querySelector('[role="menu"]'), note: !!document.querySelector('.ssg-note-editor') }));
      console.log(name, round ? '(開いて 2.2 秒後)' : '(開いて 0.7 秒後)', 'モーダルが残る:', st.modal, 'menu', st.menu, 'note', st.note);
      await browser.close();
    }
  }
})();
