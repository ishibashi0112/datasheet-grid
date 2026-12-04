const { open, shot } = require('./lib.cjs')
const { decoCheck } = require('./decocheck.cjs')
const DECOS = [
  { id: 'r-legal-1', rowKeys: ['cl-005', 'cl-006'], columnKeys: ['body'] },
  { id: 'r-sales-1', rowKeys: ['cl-020'], columnKeys: ['heading', 'body'] },
  { id: 'r-acct-1', rowKeys: ['cl-050', 'cl-051', 'cl-052'], columnKeys: ['owner', 'due'] },
  { id: 'r-buy-1', rowKeys: ['cl-new-01'], columnKeys: ['body'] },
  { id: 'r-legal-2', rowKeys: ['cl-011'], columnKeys: ['body'] },
  { id: 'r-it-1', rowKeys: ['cl-001'], columnKeys: ['article', 'heading'] },
]
;(async () => {
  const { browser, page, logs } = await open()
  const scroller = '.app > .ssg-root .ssg-scroll-container'
  const report = async (label) => { console.log(`--- ${label}`); console.log((await decoCheck(page, DECOS)).join('\n')) }
  await report('initial')
  // cl-005 の本文を長く打ち直す(行の高さが変わる)→ 下の飾りが付いてくるか
  await page.evaluate(() => { const g = window.__rd4.main(); g.selectCell(4, 3) })
  await page.waitForTimeout(200)
  await page.keyboard.press('F2')
  await page.keyboard.press('Control+End')
  await page.keyboard.type('さらに長い追記をここに書きます。'.repeat(6))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(600)
  await report('after making cl-005 longer')
  await shot(page, '16-after-longer')
  // 削除の行を隠す → 位置が上へずれる
  await page.getByLabel('削除した条を出す').uncheck()
  await page.waitForTimeout(600)
  await report('showRemoved off')
  await page.getByLabel('削除した条を出す').check()
  await page.waitForTimeout(600)
  // cl-020 まで縦スクロール
  await page.evaluate((s) => { document.querySelector(s).scrollTop = 2400 }, scroller)
  await page.waitForTimeout(500)
  await report('scrolled 2400')
  await shot(page, '16-scrolled')
  // 横スクロール
  await page.setViewportSize({ width: 800, height: 900 })
  await page.waitForTimeout(400)
  await page.evaluate((s) => { document.querySelector(s).scrollLeft = 300 }, scroller)
  await page.waitForTimeout(500)
  await report('narrow + scrollLeft 300')
  await shot(page, '16-hscroll')
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
