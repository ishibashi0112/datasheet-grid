const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5671/';
  const { browser, page, logs } = await launch({ url });
  await sleep(1000);
  await page.evaluate(() => {
    window.__mut = { cells: 0, decos: 0, decoNodesAdded: 0 };
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (t.closest('.ssg-range-decoration') || [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && n.classList.contains('ssg-range-decoration'))) {
          window.__mut.decos++;
          window.__mut.decoNodesAdded += [...m.addedNodes].filter((n) => n.nodeType === 1 && n.classList.contains('ssg-range-decoration')).length;
        } else if (t.closest('.ssg-body-row')) window.__mut.cells++;
      }
    });
    mo.observe(document.querySelector('.ssg-scroll-container'), { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const measure = async (name, setup, ms = 5000) => {
    await page.evaluate(setup);
    await sleep(800);
    await page.evaluate(() => { window.__app.renderCounter.memo = 0; window.__mut.cells = 0; window.__mut.decos = 0; window.__mut.decoNodesAdded = 0; });
    await sleep(ms);
    const r = await page.evaluate(() => ({ renderCell: window.__app.renderCounter.memo, cellMutations: window.__mut.cells, decoMutations: window.__mut.decos, decoNodesAdded: window.__mut.decoNodesAdded }));
    console.log(name.padEnd(44), JSON.stringify(r));
  };
  await measure('飾りなし・人は止める・時計だけ', () => { window.__app.setDecorationsOn(false); window.__app.setPresenceFrozen(true); window.__app.setNoMemo(false); });
  await measure('飾りあり(useMemo)・人は止める・時計だけ', () => { window.__app.setDecorationsOn(true); window.__app.setPresenceFrozen(true); window.__app.setNoMemo(false); });
  await measure('飾りあり(毎回作る)・人は止める・時計だけ', () => { window.__app.setNoMemo(true); });
  await measure('飾りあり(毎回作る)・人が動く', () => { window.__app.setPresenceFrozen(false); });
  await measure('飾りあり(useMemo)・人が動く', () => { window.__app.setNoMemo(false); });
  console.log(logs.join('\n'));
  await browser.close();
})();
