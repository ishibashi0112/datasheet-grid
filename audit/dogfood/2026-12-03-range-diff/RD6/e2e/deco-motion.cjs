// 同じ id の飾りが動くときに滑るか(motion 既定 / motion="off" / OS の視差効果を減らす)
const { chromium } = require('playwright');
const { sleep } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  for (const [name, q, rm] of [['default', '', 'no-preference'], ['off', '&motion=off', 'no-preference'], ['reduce', '', 'reduce']]) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, reducedMotion: rm });
    await page.goto(`http://localhost:5676/?view=orders&deco=1&cursor=1${q}`);
    await page.waitForSelector('.ssg-body-row');
    await sleep(300);
    // cursor の動きを待って、次の動きの間を 16ms ごとに見る
    const samples = await page.evaluate(async () => {
      const get = () => document.querySelector('.ssg-range-decoration[data-ssg-range-decoration="sato"]');
      const first = get()?.getBoundingClientRect().top;
      const t0 = performance.now();
      while (performance.now() - t0 < 2000 && get()?.getBoundingClientRect().top === first) await new Promise((r) => requestAnimationFrame(r));
      const out = [];
      const t1 = performance.now();
      while (performance.now() - t1 < 400) {
        const el = get();
        out.push(Math.round(el.getBoundingClientRect().top * 10) / 10);
        await new Promise((r) => requestAnimationFrame(r));
      }
      const el = get();
      return { first, out: [...new Set(out)], transition: getComputedStyle(el).transitionProperty + ' ' + getComputedStyle(el).transitionDuration, sameEl: true };
    });
    console.log(name, JSON.stringify(samples));
    await page.close();
  }
  await browser.close();
})();
