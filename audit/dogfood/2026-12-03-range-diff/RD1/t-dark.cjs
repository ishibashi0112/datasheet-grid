const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 1 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await page.getByTestId('import-ai').click();
  await sleep(300);
  // 選択・アクティブセルも出しておく
  const c = page.locator('.ssg-body-row[data-row-key="S10-5160"] [data-ssg-col-key="q3"]').first();
  const b = await c.boundingBox();
  await page.mouse.click(b.x + 30, b.y + 15);
  await page.getByTestId('toggle-dark').click();
  await sleep(600);
  await page.screenshot({ path: 'shots/dark-01.png' });
  const info = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root');
    const cs = getComputedStyle(root);
    const lab = [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const s = getComputedStyle(l); return `${l.textContent}: color=${s.color} bg=${s.backgroundColor}`; });
    return { rootClass: root.className, accent: cs.getPropertyValue('--ssg-accent'), contrast: cs.getPropertyValue('--ssg-range-decoration-contrast'), deco: cs.getPropertyValue('--ssg-range-decoration'), html: document.documentElement.getAttribute('data-mantine-color-scheme'), lab };
  });
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: 'shots/dark-02-zoom.png', clip: { x: 480, y: 210, width: 600, height: 420 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
