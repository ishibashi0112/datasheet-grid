const { open, shot, activeCell, focusInfo } = require('./lib.cjs')
const { decoCheck } = require('./decocheck.cjs')
const DECOS = [
  { id: 'r-legal-1', rowKeys: ['cl-005', 'cl-006'], columnKeys: ['body'] },
  { id: 'r-sales-1', rowKeys: ['cl-020'], columnKeys: ['heading', 'body'] },
  { id: 'r-acct-1', rowKeys: ['cl-050', 'cl-051', 'cl-052'], columnKeys: ['owner', 'due'] },
  { id: 'r-it-1', rowKeys: ['cl-001'], columnKeys: ['article', 'heading'] },
]
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  const firstRows = () => page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-body-row[data-pane="left"]')].slice(0, 10).map((r) => `${r.getAttribute('data-row-key')}${r.classList.contains('ssg-body-row--removed') ? '(削)' : ''}`).join(' '))
  await page.evaluate(() => window.__rd4.main().focus())
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight') // 見出し
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300)
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((m) => m.textContent))
  console.log('column menu', items.slice(0, 6))
  // 昇順を選ぶ
  for (let i = 0; i < items.length; i++) { const f = await focusInfo(page); if (f.includes('昇順')) break; await page.keyboard.press('ArrowDown') }
  await page.keyboard.press('Enter'); await page.waitForTimeout(600)
  console.log('sorted by heading asc:', await firstRows())
  console.log((await decoCheck(page, DECOS)).join('\n'))
  await shot(page, '28-sorted')
  // ↓ で削除の行を飛ばすか
  await page.keyboard.press('Control+Home'); await page.keyboard.press('ArrowRight')
  const seq = []
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(80); seq.push((await activeCell(page, main)).rowKey) }
  console.log('ArrowDown seq', seq.join(' '))
  // ▼ の順は表示の順か
  await page.keyboard.press('Control+Home')
  const nav = []
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.__rd4.main().goToNextChange()); await page.waitForTimeout(150); const t = await page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-body-row--change-target')?.getAttribute('data-row-key')); nav.push(t ? `目印:${t}` : (await activeCell(page, main)).rowKey) }
  console.log('next-change order (sorted)', nav.join(' '))
  // 全体の絞り込み: 削除の行の値で当たるか(baseline の値で通す)
  await page.getByLabel('グローバルフィルター').first().fill('天災地変')
  await page.waitForTimeout(800)
  console.log('global filter 天災地変:', await firstRows(), '| bar', await page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-bar-chip').textContent))
  await shot(page, '28-filtered')
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
