const { open, shot } = require('./lib.cjs')
const fi = (page) => page.evaluate(() => {
  const a = document.activeElement
  const shell = a?.closest?.('.ssg-shell')
  const id = shell?.getAttribute('aria-activedescendant')
  const cell = id ? document.getElementById(id) : null
  const row = cell?.closest('[role="row"]')
  return { focus: a?.tagName + '.' + (a?.className || ''), inDialog: !!a?.closest('dialog'), dialogOpen: document.querySelector('dialog')?.open, rowKey: row?.getAttribute('data-row-key'), col: cell?.getAttribute('data-ssg-col-key'), text: cell?.textContent, expanded: row?.getAttribute('aria-expanded') }
})
;(async () => {
  const { browser, page, logs } = await open('/')
  const k = page.keyboard
  await page.focus('text=ダイアログで開く')
  await k.press('Enter'); await page.waitForTimeout(500)
  console.log('開いた', JSON.stringify(await fi(page)))
  // ダイアログの中で Tab してグリッドへ
  for (let i = 0; i < 6; i++) { const f = await fi(page); if (f.focus.includes('ssg-shell')) break; await k.press('Tab') }
  console.log('グリッドへ', JSON.stringify(await fi(page)))
  await k.press('ArrowRight'); await k.press('ArrowRight')
  console.log('科目名', JSON.stringify(await fi(page)))
  await k.press('Alt+Shift+ArrowDown'); await page.waitForTimeout(300)
  console.log('開く', JSON.stringify(await fi(page)))
  await k.press('ArrowDown'); await k.press('Alt+Shift+ArrowDown'); await page.waitForTimeout(300)
  await k.press('ArrowDown'); await k.press('Alt+Shift+ArrowDown'); await page.waitForTimeout(300)
  await k.press('ArrowDown'); await page.waitForTimeout(200)
  console.log('3 段開いて子へ', JSON.stringify(await fi(page)))
  await shot(page, '22-dialog')
  // 税区分 select をダイアログの中で
  for (let i = 0; i < 4; i++) await k.press('ArrowRight')
  console.log('税区分?', JSON.stringify(await fi(page)))
  await k.press('Enter'); await page.waitForTimeout(400)
  const pop = await page.evaluate(() => {
    const lb = document.querySelector('[role="listbox"]')
    return { listbox: !!lb, inDialog: !!lb?.closest('dialog'), options: lb ? [...lb.querySelectorAll('[role="option"]')].length : 0 }
  })
  console.log('select の候補', JSON.stringify(pop))
  await shot(page, '22-dialog-select')
  await k.press('Escape'); await page.waitForTimeout(200)
  console.log('Esc 1 回(候補を閉じる)', JSON.stringify(await fi(page)))
  // 備考 custom エディタで Escape
  await k.press('ArrowRight'); await k.press('F2'); await page.waitForTimeout(200)
  await k.type('ダイアログ')
  await k.press('Escape'); await page.waitForTimeout(200)
  console.log('custom で Esc', JSON.stringify(await fi(page)))
  await k.press('Escape'); await page.waitForTimeout(200)
  console.log('もう一度 Esc', JSON.stringify(await fi(page)))
  await k.press('Escape'); await page.waitForTimeout(200)
  console.log('もう一度 Esc', JSON.stringify(await fi(page)))
  console.log('閉じた後のフォーカス', await page.evaluate(() => document.activeElement?.textContent))
  // 開き直す: ダイアログのグリッドの開閉は保存されているか
  await k.press('Enter'); await page.waitForTimeout(500)
  console.log('開き直す', JSON.stringify(await page.evaluate(() => window.__dialogGrid?.getState().closedTreeRows?.length)), JSON.stringify(await page.evaluate(() => localStorage.getItem('t4-accounts-dialog')?.slice(0, 120))))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
