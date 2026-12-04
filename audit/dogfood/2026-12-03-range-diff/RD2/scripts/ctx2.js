const { open } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const items = (page) => page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
(async () => {
  for (const seq of ['right,right', 'left,right', 'wait,right']) {
    const { browser, page, logs } = await open('/');
    const cell = page.locator(`[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]`).first();
    const out = [];
    for (const step of seq.split(',')) {
      if (step === 'left') { await cell.click(); await sleep(200); continue; }
      if (step === 'wait') { await sleep(3000); continue; }
      await cell.click({ button: 'right' });
      await sleep(500);
      out.push(JSON.stringify(await items(page)));
      await page.keyboard.press('Escape');
      await sleep(200);
    }
    console.log(seq, '=>', out.join(' then '), logs.join(' '));
    await browser.close();
  }
})();
