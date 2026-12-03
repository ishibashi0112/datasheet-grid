const { start, BASE } = require('./v2common.cjs');
(async () => {
  const h = await start('mint');
  const { page, step, shot, key, typeJa, settle, cell } = h;
  await page.goto(`${BASE}/${process.env.Q || ''}#min-pinned`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('tooltip-truncated-text-vs-chips', async () => {
    await cell(1, 'note').click();
    await key('F2');
    await settle(100);
    await key('Control+a');
    await typeJa('とても長いメモの文字でセルに入りきらない');
    await key('Enter');
    await settle(200);
    await cell(2, 'tags').click();
    await key('Enter');
    await settle(300);
    for (let i = 0; i < 3; i++) { await key('ArrowDown'); await key(' '); }
    await key('Enter');
    await settle(300);
    // 未保存でない、はみ出す文字(ほかの行)と比べるため 2 行目のメモは保存済みのまま
    const out = {};
    for (const [id, col] of [[1, 'note'], [2, 'tags'], [-1, 'tags']]) {
      await page.mouse.move(5, 5);
      await settle(300);
      const target = id === -1 ? page.locator('.ssg-pinned-row[data-pane="center"] [data-ssg-col-key="tags"]').first() : cell(id, col);
      await target.hover();
      await settle(1100);
      out[`${id}:${col}`] = { tipText: await page.evaluate(() => [...document.body.querySelectorAll('[role="tooltip"], .ssg-tooltip, [class*="tooltip"]')].map((t) => t.innerText).filter(Boolean)), data: await target.getAttribute('data-ssg-tooltip'), desc: await target.getAttribute('aria-description') };
      await shot(`tip${process.env.Q ? 'w' : ''}-${id}-${col}`, { clip: { x: 0, y: 40, width: 600, height: 230 } });
    }
    return out;
  });
  await h.finish('min-tip.json');
})();
