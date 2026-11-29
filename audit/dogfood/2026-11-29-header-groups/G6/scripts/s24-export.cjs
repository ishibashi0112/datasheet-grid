const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const csv = (o) => page.evaluate((o) => window.__g6.grid().exportCsv(o).split('\r\n').slice(0, 4).join('\n'), o)
  console.log('--- default (groups off)\n' + (await csv({})).split('\n').slice(0, 2).join('\n'))
  console.log('--- includeColumnGroups\n' + (await csv({ includeColumnGroups: true })))
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false)); await page.waitForTimeout(300)
  console.log('--- w2 closed\n' + (await csv({ includeColumnGroups: true })))
  const data = await page.evaluate(() => { const d = window.__g6.grid().getExportData({ includeColumnGroups: true }); return { groups: d.columnGroups, headers: d.headers ?? d.columns?.map((c) => c.key) } })
  console.log('--- getExportData.columnGroups', JSON.stringify(data.groups), '\nheaders', JSON.stringify(data.headers).slice(0, 300))
  console.log('--- TSV with total row\n' + (await page.evaluate(() => window.__g6.grid().exportCsv({ includeColumnGroups: true, includeTotalRow: true, delimiter: '\t' }).split('\r\n').slice(-2).join('\n'))))
  // 選択の範囲のエクスポート
  await L.clickCell(page, 0, 'd1'); await page.keyboard.down('Shift'); await L.clickCell(page, 1, 'd10'); await page.keyboard.up('Shift')
  console.log('--- scope selection\n' + (await csv({ includeColumnGroups: true, scope: 'selection' })))
  // コピーの中身
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5606' })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
  console.log('--- clipboard\n' + JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
