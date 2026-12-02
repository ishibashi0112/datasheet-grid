// Excel のキーを入力行で押す
const { open, changes, rowsLen } = require('./lib.cjs');
const q = process.argv[2] || '?rows=50';
(async () => {
  const run = async (label, fn) => {
    const { browser, page, logs } = await open(q);
    const st = () => page.evaluate(() => { const l = document.querySelector('.ssg-body-row--new[data-pane=left]'); const c = document.querySelector('.ssg-body-row--new[data-pane=center]'); return l ? { state: l.getAttribute('data-ssg-new-row'), text: (l.textContent + '|' + c.textContent).replace(/\s+/g, ' ') } : null; });
    await fn(page);
    await page.waitForTimeout(250);
    const c = await changes(page);
    console.log(label, '=> rows', await rowsLen(page), 'newRow', JSON.stringify(await st()), 'added', c.addedCount, 'cells', c.cellCount, 'sel', JSON.stringify(await page.evaluate(() => window.__e5.grid().getSelection())), 'calls', await page.evaluate(() => window.__e5.createRowCalls()), logs.length ? logs.map((l) => l.split('\n')[0].slice(0, 160)) : '');
    await browser.close();
  };
  const toInput = async (page, col) => { await page.click('#btn-add'); for (let i = 0; i < col; i++) await page.keyboard.press('ArrowRight'); };
  await run('Ctrl+D on empty input row (qty)', async (p) => { await toInput(p, 2); await p.keyboard.press('Control+d'); });
  await run('Ctrl+R on empty input row (name)', async (p) => { await toInput(p, 1); await p.keyboard.press('Control+r'); });
  await run('Ctrl+; on empty input row (dueDate)', async (p) => { await toInput(p, 6); await p.keyboard.press('Control+;'); });
  await run('Ctrl+D on draft input row (qty)', async (p) => { await toInput(p, 0); await p.keyboard.type('d-1'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Control+d'); });
  await run('Ctrl+; on draft input row', async (p) => { await toInput(p, 0); await p.keyboard.type('d-1'); await p.keyboard.press('Tab'); for (let i = 0; i < 5; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Control+;'); });
  await run('Shift+Space on input row', async (p) => { await toInput(p, 1); await p.keyboard.press('Shift+Space'); });
  await run('Ctrl+Space on input row', async (p) => { await toInput(p, 1); await p.keyboard.press('Control+Space'); });
  await run('Ctrl+Enter in input row editor (1 cell)', async (p) => { await toInput(p, 0); await p.keyboard.type('ce-1'); await p.keyboard.press('Control+Enter'); });
  await run('Delete on draft input row cell', async (p) => { await toInput(p, 0); await p.keyboard.type('del-1'); await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Delete'); });
  await run('Ctrl+A then Delete with active on input row', async (p) => { await toInput(p, 1); await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); });
  await run('Shift+ArrowUp from input row', async (p) => { await toInput(p, 1); await p.keyboard.press('Shift+ArrowUp'); await p.keyboard.press('Shift+ArrowUp'); });
  await run('Ctrl+C on input row', async (p) => { await toInput(p, 0); await p.keyboard.press('Control+c'); console.log('  clipboard', JSON.stringify(await p.evaluate(() => navigator.clipboard.readText()))); });
})();
