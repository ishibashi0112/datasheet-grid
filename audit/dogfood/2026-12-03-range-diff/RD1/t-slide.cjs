const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => window.__app.setPresenceFrozen(true));
  const run = async (motion) => {
    await page.evaluate((m) => window.__app.setMotion(m), motion);
    await sleep(300);
    const keys = await page.evaluate(() => window.__app.rows().slice(0, 12).map((r) => r.code));
    await page.evaluate((k) => window.__app.placePresence('u-sato', k, 'q1'), keys[1]);
    await sleep(500);
    const samples = await page.evaluate(async (k) => {
      const el = () => document.querySelector('[data-ssg-range-decoration="user-u-sato"]');
      const before = el();
      window.__app.placePresence('u-sato', k, 'q3');
      const out = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 450) {
        await new Promise((r) => requestAnimationFrame(r));
        const e = el();
        const r = e.getBoundingClientRect();
        out.push(`${Math.round(performance.now() - t0)}ms:${Math.round(r.left)},${Math.round(r.top)}${e === before ? '' : '(新しい要素)'}`);
      }
      return out;
    }, keys[8]);
    console.log(motion, samples.filter((_, i) => i % 3 === 0).join(' '));
  };
  await run('on');
  await run('off');
  // OS の「視差効果を減らす」+ auto
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await run('auto');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await run('auto');
  console.log(logs.join('\n'));
  await browser.close();
})();
