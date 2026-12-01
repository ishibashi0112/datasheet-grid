const { open, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => {
    window.__live = [];
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (!(n instanceof Element)) continue;
          const live = n.matches('[role=status],[role=alert]') ? [n] : [...n.querySelectorAll('[role=status],[role=alert]')];
          for (const l of live) window.__live.push(`追加: role=${l.getAttribute('role')} 追加時の文字="${l.textContent}"`);
        }
        if (m.type === 'characterData' || (m.type === 'childList' && m.target instanceof Element && m.target.closest('[role=status],[role=alert]') && m.addedNodes.length && !(m.addedNodes[0] instanceof Element && m.addedNodes[0].matches('[role=status],[role=alert]')))) {
          const t = (m.target.nodeType === 3 ? m.target.parentElement : m.target).closest('[role=status],[role=alert]');
          if (t) window.__live.push(`中身の変化: role=${t.getAttribute('role')} 文字="${t.textContent}"`);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.type('zz', { delay: 50 });
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.__serverSettings.delayMs = 800; });
  await clickCell(page, 'IN-00003', 'partId');
  await page.keyboard.press('F2');
  await page.waitForTimeout(1200);
  await page.keyboard.type('qq', { delay: 50 });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.__serverSettings.fail = true; });
  await clickCell(page, 'IN-00004', 'partId');
  await page.keyboard.press('F2');
  await page.waitForTimeout(1200);
  console.log((await page.evaluate(() => window.__live)).join('\n'));
  await browser.close();
})();
