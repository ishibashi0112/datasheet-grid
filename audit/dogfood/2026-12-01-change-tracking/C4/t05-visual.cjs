const { open, clickCell, typeInCell, cellBox } = require('./helpers.cjs')
;(async () => {
  const variant = process.argv[2] || 'normal'
  const dsf = Number(process.argv[3] || 2)
  const query = variant === 'dark' ? '?fail=0&dark=1' : variant === 'orange' ? '?fail=0&orange=1' : variant === 'darkorange' ? '?fail=0&dark=1&orange=1' : '?fail=0'
  const { browser, page, logs } = await open({ query, context: { deviceScaleFactor: dsf, viewport: { width: 1400, height: 800 } } })
  if (variant === 'forced') await page.emulateMedia({ forcedColors: 'active' })
  if (variant === 'contrast') await page.emulateMedia({ contrast: 'more' })
  if (variant === 'forced-dark') await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  await typeInCell(page, 'INS-0001', 'equipment', '非常用発電機 EG-9') // メモ + 未保存
  await typeInCell(page, 'INS-0002', 'pressure', '300')
  await typeInCell(page, 'INS-0003', 'temperature', '999') // エラー + 未保存
  await typeInCell(page, 'INS-0005', 'temperature', '75') // 基準超え(自前の赤字)+ 未保存
  await clickCell(page, 'INS-0004', 'abnormal')
  await page.keyboard.press('Space')
  await page.waitForTimeout(150)
  // result chip change (conditional format chip + unsaved)
  await clickCell(page, 'INS-0006', 'result')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  // range selection over unsaved cells
  await clickCell(page, 'INS-0002', 'temperature')
  await clickCell(page, 'INS-0003', 'pressure', { modifiers: ['Shift'] })
  // active cell on unsaved
  await page.waitForTimeout(300)
  await page.evaluate(() => window.__grid.scrollToTop())
  await page.evaluate(() => document.querySelector('main .ssg-scroll-container').scrollLeft = 0)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `shots/05-${variant}-dsf${dsf}.png`, clip: { x: 0, y: 140, width: 1100, height: 330 } })
  const b = await cellBox(page, 'INS-0003', 'temperature')
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `shots/05-${variant}-tooltip.png`, clip: { x: b.x - 200, y: b.y - 60, width: 520, height: 160 } })
  const styles = await page.evaluate(() => {
    const m = document.querySelector('main .ssg-body-cell--unsaved .ssg-unsaved-mark')
    const cs = getComputedStyle(m)
    const rh = document.querySelector('main .ssg-row-header-cell--unsaved')
    const before = getComputedStyle(rh, '::before'), after = getComputedStyle(rh, '::after')
    return { mark: { w: cs.width, h: cs.height, bg: cs.backgroundColor, border: cs.borderTopColor + ' ' + cs.borderLeftColor, clip: cs.clipPath, fca: cs.forcedColorAdjust }, rhBefore: { content: before.content, bg: before.backgroundColor, w: before.width }, rhAfter: { content: after.content, bg: after.backgroundColor } }
  })
  console.log(variant, JSON.stringify(styles))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
