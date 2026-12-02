// 各種類のエディタを開いて属性を見る
const { open, shot, selectCell } = require('./lib.cjs')
const { dumpEditor } = require('./dump.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const k = page.keyboard
  const targets = [['S0003','select'],['S0004','multi'],['S0012','multi-search'],['S0005','date-cal'],['S0006','time'],['S0015','time-list'],['S0007','datetime'],['S0002','number'],['S0001','text']]
  for (const [id, label] of targets) {
    await selectCell(page, id, 'value')
    await k.press('Enter')
    await page.waitForTimeout(400)
    console.log('=====', id, label)
    console.log(JSON.stringify(await dumpEditor(page), null, 1))
    await shot(page, `03-editor-${label}`)
    await k.press('Escape')
    await page.waitForTimeout(150)
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
