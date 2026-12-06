const { open, shot, st, hit, spannedRect } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('')
  const out = (...a) => console.log(...a)
  const sc = await page.evaluate(() => { const b = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  out('scroll container', sc)
  // ORD-000005 の先頭(表示行 27)を上に
  await page.evaluate(() => window.__grid.scrollToRow(27, { align: 'start' }))
  await page.waitForTimeout(300)
  let r = await spannedRect(page, 'orderNo', 'ORD-000005')
  out('ORD5 rect', r)
  await shot(page, 'big-top')
  const cx = r[0].x + r[0].w / 2
  const positions = [r[0].y + 5, r[0].y + r[0].h / 2, Math.min(r[0].y + r[0].h - 3, sc.y + sc.h - 5)]
  for (const y of positions) {
    const h = await hit(page, cx, y)
    const before = await st(page)
    await page.mouse.click(cx, y)
    await page.waitForTimeout(150)
    const after = await st(page)
    out('click y', Math.round(y), 'hit', h, 'active', after.active, 'sel', JSON.stringify(after.sel), 'scroll', before.scroll.top, '->', after.scroll.top)
  }
  // ホイールで span の中ほどへ(span の先頭は画面より上)
  await page.mouse.move(cx, sc.y + 200)
  await page.mouse.wheel(0, 3000)
  await page.waitForTimeout(400)
  r = await spannedRect(page, 'orderNo', 'ORD-000005')
  out('after wheel ORD5 rect', r, (await st(page)).scroll)
  await shot(page, 'big-mid')
  for (const y of [sc.y + 60, sc.y + 300, sc.y + sc.h - 10]) {
    const h = await hit(page, cx, y)
    const before = await st(page)
    await page.mouse.click(cx, y)
    await page.waitForTimeout(150)
    const after = await st(page)
    out('mid click y', Math.round(y), 'hit', h, 'active', after.active, 'sel', JSON.stringify(after.sel), 'scroll', before.scroll.top, '->', after.scroll.top)
  }
  await shot(page, 'big-mid-clicked')
  // customer 列(結合は ORD5 と続く注文まで)も押す
  const rc = await spannedRect(page, 'customer')
  out('customer spans', rc)
  if (rc[0]) {
    const y = sc.y + 300
    const h = await hit(page, rc[0].x + 30, y)
    await page.mouse.click(rc[0].x + 30, y)
    await page.waitForTimeout(150)
    out('customer click', h, await st(page))
  }
  // 結合の中の品名を押してから左へ(結合に入る)→ 右へ出る
  await page.mouse.click(cx + 400, sc.y + 300)
  await page.waitForTimeout(150)
  const startSt = await st(page)
  out('product click', startSt.active)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(80)
  out('left1', (await st(page)).active)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(80)
  out('left2', (await st(page)).active)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80)
  out('right1', (await st(page)).active)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80)
  out('right2', (await st(page)).active)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80)
  out('right3', (await st(page)).active)
  // 結合の中で PageDown
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(80)
  out('back to orderNo', (await st(page)).active)
  for (let i = 0; i < 3; i++) {
    const b = await st(page)
    await page.keyboard.press('PageDown'); await page.waitForTimeout(250)
    const a = await st(page)
    out('PageDown', b.active, '->', a.active, 'scroll', b.scroll.top, '->', a.scroll.top)
  }
  for (let i = 0; i < 2; i++) {
    const b = await st(page)
    await page.keyboard.press('PageUp'); await page.waitForTimeout(250)
    const a = await st(page)
    out('PageUp', b.active, '->', a.active, 'scroll', b.scroll.top, '->', a.scroll.top)
  }
  await shot(page, 'big-pageup')
  out(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
