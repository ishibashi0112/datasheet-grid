const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch();
  // A) spurious onTreeRowOpenChange
  await page.goto(L.BASE + '/repro', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(500);
  const rowsState = async () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-row-key]')].filter((r) => r.getAttribute('data-pane') !== 'left' || true).map((r) => `${r.getAttribute('data-row-key')}:${r.getAttribute('aria-expanded')}`).filter((v, i, a) => a.indexOf(v) === i).join(' '));
  console.log('initial rows:', await rowsState(), 'closedTreeRows=', JSON.stringify(await page.evaluate(() => window.__g.getState().closedTreeRows)), 'states=', await page.textContent('[data-testid=states]'));
  await page.click('[data-testid=open-a]');
  await page.waitForTimeout(300);
  console.log('after setTreeRowOpen(a,true) on already-open a: events=', JSON.stringify(await page.textContent('[data-testid=events]')), 'onStateChange count=', await page.textContent('[data-testid=states]'), 'rows:', await rowsState());
  await page.click('[data-testid=close-b]');
  await page.waitForTimeout(300);
  console.log('after setTreeRowOpen(b,false) on already-closed b: events=', JSON.stringify(await page.textContent('[data-testid=events]')), 'onStateChange count=', await page.textContent('[data-testid=states]'));
  await page.click('[data-testid=reveal-a1]');
  await page.waitForTimeout(300);
  console.log('after revealRow(a1) (parent already open): events=', JSON.stringify(await page.textContent('[data-testid=events]')), 'onStateChange count=', await page.textContent('[data-testid=states]'));
  // toggle click on a (closes), then setTreeRowOpen(a,true) (opens) -> normal
  console.log('console:', logs.join(' / ') || '(none)');
  // B) late rows with initialState.closedTreeRows
  logs.length = 0;
  await page.goto(L.BASE + '/repro?late=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(800);
  console.log('late rows: rows:', await rowsState(), 'closedTreeRows=', JSON.stringify(await page.evaluate(() => window.__g.getState().closedTreeRows)));
  console.log('console:', logs.join(' / ') || '(none)');
  await browser.close();
})();
