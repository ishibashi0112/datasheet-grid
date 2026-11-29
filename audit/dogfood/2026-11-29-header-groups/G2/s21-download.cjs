const { open } = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await open(undefined, { context: { acceptDownloads: true } });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid="download-csv"]')]);
  console.log('filename', dl.suggestedFilename());
  const p = await dl.path();
  const buf = fs.readFileSync(p);
  fs.writeFileSync('out-download.csv', buf);
  console.log('BOM', buf.slice(0, 3).toString('hex'));
  const text = buf.toString('utf8').replace(/^﻿/, '');
  const lines = text.split('\r\n');
  const counts = [...new Set(lines.filter(Boolean).map((l) => l.split(',').length))];
  console.log('lines', lines.length, 'field counts', counts);
  console.log(lines.slice(0, 3).join('\n'));
  await browser.close();
})();
