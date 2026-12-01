const L = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await L.open();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-download').click()]);
  const p = '../../shots/download.csv';
  await dl.saveAs(p);
  const buf = fs.readFileSync(p);
  console.log('ファイル名', dl.suggestedFilename(), 'BOM', buf[0] === 0xef && buf[1] === 0xbb, '行数', buf.toString('utf8').split('\r\n').length);
  console.log(buf.toString('utf8').split('\r\n').slice(0, 4).join('\n'));
  // CSV モーダル
  await page.getByTestId('csv').click();
  await page.waitForTimeout(500);
  console.log('モーダルの先頭', (await page.getByTestId('csv-text').inputValue()).split('\n').slice(0, 3).join(' | '));
  await L.shot(page, '36-csv-modal.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
