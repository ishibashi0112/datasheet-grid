// キーボードだけ: Tab で表へ入り、矢印で値の列へ
const { open, shot, activeInfo, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const k = page.keyboard
  const path = []
  for (let i = 0; i < 8; i++) {
    await k.press('Tab')
    path.push(await activeInfo(page))
  }
  console.log('Tab path:\n' + path.join('\n'))
  // 表へ入った後の最初の矢印
  await k.press('ArrowDown')
  const act = () => page.evaluate(() => {
    const shell = document.querySelector('.ssg-shell')
    const id = shell?.getAttribute('aria-activedescendant')
    const el = id ? document.getElementById(id) : null
    return { id, text: el?.textContent, colindex: el?.getAttribute('aria-colindex'), rowindex: el?.closest('[role=row]')?.getAttribute('aria-rowindex') , ae: document.activeElement?.tagName + ' ' + (document.activeElement?.getAttribute('data-ssg-ime-input') !== null ? 'ime-input' : '')}
  })
  console.log('after ArrowDown', await act())
  await k.press('ArrowRight'); await k.press('ArrowRight'); await k.press('ArrowRight')
  console.log('at value col', await act())
  await k.press('End'); console.log('End', await act())
  await k.press('Home'); console.log('Home', await act())
  await shot(page, '02-kb-home')
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
