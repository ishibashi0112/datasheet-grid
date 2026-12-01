const { open, cellBox, checkMarks } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs, context } = await open({ query: '?fail=0', context: { viewport: { width: 820, height: 1000 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } })
  const cdp = await context.newCDPSession(page)
  const evs = []
  await page.evaluate(() => {
    window.__evs = []
    for (const t of ['contextmenu', 'touchstart', 'touchend', 'pointerdown', 'pointerup', 'click', 'dblclick']) document.addEventListener(t, (e) => window.__evs.push(t + ':' + (e.pointerType ?? '')), true)
  })
  // tap to select, double-tap to edit
  let b = await cellBox(page, 'INS-0002', 'pressure')
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(100)
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(400)
  const editing = await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.getAttribute('aria-label'))
  console.log('after double tap', editing)
  if (editing.startsWith('INPUT')) {
    await page.keyboard.press('Control+A')
    await page.keyboard.type('321')
    await page.keyboard.press('Enter')
  }
  await page.waitForTimeout(300)
  console.log(JSON.stringify(await checkMarks(page)))
  // status button tap (renderCell setValue)
  const btn = page.locator('main .ssg-body-row[data-row-key="INS-0003"] button.status-done').first()
  await btn.scrollIntoViewIfNeeded()
  const bb = await btn.boundingBox()
  if (bb) await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2)
  await page.waitForTimeout(300)
  console.log('after tap status button', JSON.stringify(await checkMarks(page)))
  // long press via CDP
  b = await cellBox(page, 'INS-0002', 'pressure')
  const x = b.x + b.width / 2, y = b.y + b.height / 2
  await page.evaluate(() => (window.__evs = []))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await page.waitForTimeout(1200)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(500)
  console.log('events', JSON.stringify(await page.evaluate(() => window.__evs)))
  const menu = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent))
  console.log('menu after long press', menu)
  await page.screenshot({ path: 'shots/07-touch-longpress.png' })
  // CDP synthesize long press gesture
  if (menu.length === 0) {
    await page.evaluate(() => (window.__evs = []))
    await cdp.send('Input.synthesizeTapGesture', { x, y, duration: 1000, tapCount: 1, gestureSourceType: 'touch' })
    await page.waitForTimeout(600)
    console.log('events synth', JSON.stringify(await page.evaluate(() => window.__evs)))
    console.log('menu after synth', await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent)))
    await page.screenshot({ path: 'shots/07-touch-longpress2.png' })
  }
  // tap the revert item if present
  const item = page.getByRole('menuitem', { name: 'このセルの変更を取り消す' })
  if (await item.count()) {
    const ib = await item.boundingBox()
    console.log('menu item height', ib.height)
    await page.touchscreen.tap(ib.x + ib.width / 2, ib.y + ib.height / 2)
    await page.waitForTimeout(300)
    console.log('after revert tap', JSON.stringify(await checkMarks(page)))
  }
  // tooltip on touch? tap unsaved cell and see whether a tooltip appears
  b = await cellBox(page, 'INS-0003', 'status')
  await page.touchscreen.tap(b.x + 10, b.y + b.height / 2)
  await page.waitForTimeout(900)
  console.log('tooltip after tap', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent + '|' + getComputedStyle(t).opacity)))
  await page.screenshot({ path: 'shots/07-touch-after.png' })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
