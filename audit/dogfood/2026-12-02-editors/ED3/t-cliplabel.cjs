const { open, shot, getRow, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/?clip=label')
  const log = (...a) => console.log(...a)
  // 行 1〜9 のラベル・担当をコピーして行 30〜 へ貼る → 値が同じか
  await cell(page, 1, 'labels').click()
  await page.keyboard.down('Shift'); await cell(page, 9, 'assignees').click(); await page.keyboard.up('Shift')
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  log('clip', JSON.stringify(clip))
  const src = await page.evaluate(() => { const by = new Map(window.__app.rows().map(r => [r.id, r])); const o = []; for (let i = 1; i <= 9; i++) o.push([by.get(i).labels, by.get(i).assignees]); return o })
  await (await show(page, 30, 'labels')).click()
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  const dst = await page.evaluate(() => { const by = new Map(window.__app.rows().map(r => [r.id, r])); const o = []; for (let i = 30; i <= 38; i++) o.push([by.get(i).labels, by.get(i).assignees]); return o })
  let mism = 0
  for (let i = 0; i < 9; i++) if (JSON.stringify(src[i]) !== JSON.stringify(dst[i])) { mism++; log('MISMATCH', i + 1, JSON.stringify(src[i]), '→', JSON.stringify(dst[i])) }
  log('mismatches', mism)
  // 曖昧になる名前: 候補に「設計」と「レビュー待ち」が無いので OK。CSV のラベル
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()])
  const p = __dirname + '/shots/issues-label.csv'; await dl.saveAs(p)
  log(require('fs').readFileSync(p, 'utf8').split('\n').slice(0, 3).join('\n'))
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
