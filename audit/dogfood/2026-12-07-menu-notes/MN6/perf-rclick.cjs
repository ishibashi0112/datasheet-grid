// 大きな表(?rows=200000)で全体を選んで右クリックしたとき、メニューが出るまでの時間(1.17 の書き方の表)。
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5786/';
const query = process.argv[3] || '?rows=200000&motion=off';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto(base + query, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await sleep(800);
  const xy = async (r, c) => { const b = await page.locator(`.grid-area [data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const out = {};
  for (const [name, prep] of [
    ['single', async () => { const [x, y] = await xy(3, 'dept'); await page.mouse.click(x, y); }],
    ['all-selected', async () => { const [x, y] = await xy(3, 'dept'); await page.mouse.click(x, y); await page.keyboard.press('Control+a'); await sleep(300); }],
    ['edited-then-all', async () => { const [x, y] = await xy(4, 'memo'); await page.mouse.click(x, y); await page.keyboard.type('abc'); await page.keyboard.press('Enter'); await page.keyboard.press('Control+a'); await sleep(300); }],
  ]) {
    const times = [];
    for (let i = 0; i < 4; i++) {
      await prep();
      const [x, y] = await xy(3, 'dept');
      const t = await page.evaluate(([x, y]) => new Promise((resolve) => {
        const t0 = performance.now();
        const obs = new MutationObserver(() => {
          if (document.querySelector('[role="menu"]')) { obs.disconnect(); requestAnimationFrame(() => resolve(performance.now() - t0)); }
        });
        obs.observe(document.body, { childList: true, subtree: true });
        const target = document.elementFromPoint(x, y);
        target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2, buttons: 2, clientX: x, clientY: y }));
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2, buttons: 2, clientX: x, clientY: y }));
        target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y }));
        setTimeout(() => resolve(-1), 5000);
      }), [x, y]);
      times.push(Math.round(t));
      await page.keyboard.press('Escape');
      await sleep(200);
    }
    out[name] = times;
  }
  console.log(JSON.stringify(out));
  await browser.close();
})();
