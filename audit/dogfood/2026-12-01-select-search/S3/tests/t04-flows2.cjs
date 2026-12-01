const { launch, BASE, shot, cellOf, rowOf, changeCount, probe, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
async function jpResidue(page, label) {
  const found = await page.evaluate((src) => {
    const re = new RegExp(src);
    const out = [];
    const roots = [...document.querySelectorAll('.ssg-select-editor-popover, .ssg-cell-editor, .ssg-root')];
    for (const root of roots) {
      const all = [root, ...root.querySelectorAll('*')];
      for (const el of all) {
        for (const attr of ['aria-label', 'title', 'placeholder', 'aria-description', 'aria-roledescription', 'aria-valuetext']) {
          const v = el.getAttribute(attr);
          if (v && re.test(v)) out.push(`${el.tagName}.${el.className}[${attr}]=${v}`);
        }
        if (el.matches('.ssg-select-editor-popover *') && !el.closest('[role=option]')) {
          for (const n of el.childNodes) if (n.nodeType === 3 && re.test(n.textContent)) out.push(`text:${el.className}:${n.textContent}`);
        }
      }
    }
    return [...new Set(out)];
  }, CJK.source);
  log('JP-RESIDUE', label, JSON.stringify(found.slice(0, 15)));
}
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + (process.env.PATH_ || '/employees'));
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1000);
  const P = process.env.P || '04';
  await jpResidue(page, 'grid idle');

  // E. failure + retry click
  await page.locator('[data-testid=fail-toggle]').check();
  await cellOf(page, 'E00032', 'managerId').dblclick();
  await page.waitForTimeout(100);
  await jpResidue(page, 'loading');
  await page.waitForTimeout(800);
  await jpResidue(page, 'failed');
  // make next call succeed: flip the module setting via the checkbox would blur the editor; instead use page.evaluate on the label? use keyboard? we use direct module var through window hook
  await page.evaluate(() => { /* no hook */ });
  const retry = page.locator('.ssg-select-editor-retry');
  log('E retry visible', await retry.isVisible());
  await retry.click();
  await page.waitForTimeout(100);
  log('E after retry click (still fail mode)', JSON.stringify(await popoverInfo(page)).slice(0, 300), 'active', await page.evaluate(() => document.activeElement?.className));
  await page.waitForTimeout(900);
  log('E after retry result', JSON.stringify((await popoverInfo(page)).status));
  await page.keyboard.press('Escape');
  await page.locator('[data-testid=fail-toggle]').uncheck();

  // J. No match on Department
  await cellOf(page, 'E00040', 'department').click();
  await page.keyboard.type('zzzq', { delay: 50 });
  await page.waitForTimeout(200);
  const j = await popoverInfo(page);
  log('J nomatch', JSON.stringify(j.status), j.expanded, j.optionCount);
  await jpResidue(page, 'nomatch');
  await page.screenshot({ path: shot(P + '-J-nomatch.png') });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  log('J after Enter still open', (await popoverInfo(page)).open, (await popoverInfo(page)).inputValue);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  log('J after Esc', JSON.stringify(await popoverInfo(page)).slice(0, 80));

  // Manager no match
  await cellOf(page, 'E00041', 'managerId').click();
  await page.keyboard.type('xyzxyz', { delay: 30 });
  await page.waitForTimeout(1000);
  log('J2 manager nomatch', JSON.stringify((await popoverInfo(page)).status));
  await page.keyboard.press('Escape');

  // F. Title freeText
  const c0 = await changeCount(page);
  await cellOf(page, 'E00042', 'title').click();
  await page.keyboard.type('Chief Happiness Officer', { delay: 20 });
  await page.waitForTimeout(150);
  const f = await popoverInfo(page);
  log('F typing', f.inputValue, 'opts', f.optionCount, 'hl', f.options.filter((o) => o.hl).length, JSON.stringify(f.status));
  await page.screenshot({ path: shot(P + '-F-freetext.png') });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('F row', (await rowOf(page, 'E00042'))?.title, 'changes+', (await changeCount(page)) - c0);
  // label-equal lowercase
  await cellOf(page, 'E00043', 'title').click();
  await page.keyboard.type('senior  engineer', { delay: 20 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('F2 row', JSON.stringify((await rowOf(page, 'E00043'))?.title));
  // full-width
  await cellOf(page, 'E00044', 'title').click();
  await page.keyboard.press('F2');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'ｄｅｓｉｇｎｅｒ', selectionStart: 8, selectionEnd: 8 });
  await cdp.send('Input.insertText', { text: 'ＤＥＳＩＧＮＥＲ' });
  await page.waitForTimeout(150);
  log('F3 popover', JSON.stringify(await popoverInfo(page)).slice(0, 250));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('F3 row', JSON.stringify((await rowOf(page, 'E00044'))?.title));
  // blur commit by clicking outside input
  await cellOf(page, 'E00045', 'title').click();
  await page.keyboard.type('Intern', { delay: 20 });
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(300);
  log('F4 blur row', JSON.stringify((await rowOf(page, 'E00045'))?.title), 'focus', await page.evaluate(() => document.activeElement?.dataset?.testid));
  // ArrowDown into list then blur -> what is committed?
  await cellOf(page, 'E00046', 'title').click();
  await page.keyboard.type('sen', { delay: 20 });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  log('F5 after ArrowDown', JSON.stringify(await popoverInfo(page)).slice(0, 300));
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(300);
  log('F5 blur row', JSON.stringify((await rowOf(page, 'E00046'))?.title));

  // G. Office: select w/o search + fillRow
  const c1 = await changeCount(page);
  await cellOf(page, 'E00050', 'office').dblclick();
  await page.waitForTimeout(200);
  await page.screenshot({ path: shot(P + '-G-office.png') });
  const g = await popoverInfo(page);
  log('G office popover', g.inputValue, g.optionCount);
  await page.locator('.ssg-select-editor-popover [role=option]', { hasText: 'London' }).click();
  await page.waitForTimeout(200);
  const rg = await rowOf(page, 'E00050');
  log('G row', rg.office, rg.officeCode, rg.timezone, 'changes+', (await changeCount(page)) - c1);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  const rgu = await rowOf(page, 'E00050');
  log('G undo', rgu.office, rgu.officeCode, rgu.timezone);
  // typeahead in non-search select: type 'n' then Enter
  await cellOf(page, 'E00051', 'office').click();
  await page.keyboard.press('Enter');
  await page.keyboard.type('new', { delay: 40 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const rg2 = await rowOf(page, 'E00051');
  log('G2 typeahead row', rg2.office, rg2.officeCode, rg2.timezone);

  // H. Escape cancels department
  const before = await rowOf(page, 'E00052');
  await cellOf(page, 'E00052', 'department').click();
  await page.keyboard.type('fin', { delay: 40 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  log('H after esc same', JSON.stringify(before?.department), JSON.stringify((await rowOf(page, 'E00052'))?.department));
  // click outside cancels department
  await cellOf(page, 'E00052', 'department').click();
  await page.keyboard.type('fin', { delay: 40 });
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(200);
  log('H2 blur cancels', JSON.stringify((await rowOf(page, 'E00052'))?.department), 'popover', (await popoverInfo(page)).open);

  await browser.close();
  console.log('--- logs');
  logs.forEach((l) => console.log(l.type, l.text.slice(0, 400)));
})();
