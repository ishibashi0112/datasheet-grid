const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const query = process.argv[2] || '?arrive=0&reveal=only';
const out = process.argv[3] || 'tree';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.addInitScript({ path: path.join(__dirname, 'perf-init.js') });
  await page.goto('http://localhost:5632/' + query);
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  for (let i = 0; i < 5; i++) { await page.click('[data-testid=add-one]'); await page.waitForTimeout(500); }
  const { profile } = await cdp.send('Profiler.stop');
  // self time per function
  const self = new Map();
  const total = profile.endTime - profile.startTime;
  const dt = new Map();
  profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) || 0) + (profile.timeDeltas[i] || 0)));
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const [id, t] of dt) {
    const n = byId.get(id);
    const cf = n.callFrame;
    const key = `${cf.functionName || '(anon)'} ${path.basename(cf.url)}:${cf.lineNumber}:${cf.columnNumber}`;
    self.set(key, (self.get(key) || 0) + t);
  }
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  console.log('total ms', (total / 1000).toFixed(0));
  for (const [k, t] of top) console.log((t / 1000).toFixed(1).padStart(8), k);
  fs.writeFileSync(path.join(__dirname, '..', 'perf', `profile-${out}.cpuprofile`), JSON.stringify(profile));
  await browser.close();
})();
