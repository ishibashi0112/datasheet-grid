const { open, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('http://localhost:5653/?clip=label')
  await cell(page, 1, 'labels').click()
  await page.keyboard.down('Shift'); await cell(page, 2, 'updatedAt').click(); await page.keyboard.up('Shift')
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300)
  const r = await page.evaluate(async () => { const items = await navigator.clipboard.read(); const out = []; for (const it of items) for (const t of it.types) out.push([t, (await (await it.getType(t)).text()).slice(0, 600)]); return out })
  console.log(JSON.stringify(r, null, 1))
  // Google スプレッドシートの html 形式で貼る(text/plain と text/html の両方)
  await page.evaluate(async () => {
    const html = '<google-sheets-html-origin><table><tr><td>UI、テスト</td><td>佐藤 翔太</td></tr></table>'
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob(['UI、テスト\t佐藤 翔太'], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })])
  })
  await cell(page, 5, 'labels').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  console.log(await page.evaluate(() => { const r = window.__app.rows().find(x => x.id === 5); return JSON.stringify([r.labels, r.assignees]) }))
  await browser.close()
})()
