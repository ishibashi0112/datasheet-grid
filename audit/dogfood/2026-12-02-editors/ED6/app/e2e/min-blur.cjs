const { start, BASE } = require('./v2common.cjs');
(async () => {
  const h = await start('minb');
  const { page, step, type, settle, cell, rowValue, editorInfo } = h;
  await page.goto(`${BASE}/#min-pinned`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('blur-variants', async () => {
    const res = {};
    const cases = [
      ['click', 'day', '1214'], ['focus()', 'day', '1215'], ['click', 'start', '2500'], ['click', 'day', '1313'], ['focus()', 'start', '0745'],
    ];
    let id = 1;
    for (const [how, col, text] of cases) {
      const before = await rowValue(id, col);
      await cell(id, col).click();
      await type(text);
      await settle(150);
      if (how === 'click') await page.getByTestId('outside').click();
      else await page.evaluate(() => document.querySelector('[data-testid="outside"]').focus());
      await settle(300);
      res[`${how} ${col} ${text}`] = `${before} -> ${await rowValue(id, col)} open=${(await editorInfo()).open}`;
      id = id === 1 ? 2 : 1;
    }
    return res;
  });
  await h.finish('min-blur.json');
})();
