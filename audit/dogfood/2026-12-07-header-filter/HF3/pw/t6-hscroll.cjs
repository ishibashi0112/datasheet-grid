// 狭い画面: 欄の Tab で横に流れるか・横に流したときの欄・固定列の境
const { open, filterInput, state, counts, active } = require('./common.cjs')
const label = process.argv[2] || 'dev'
;(async () => {
  const { browser, page, logs } = await open('', { context: { viewport: { width: 760, height: 800 } } })
  const vis = async () => page.evaluate(() => {
    const a = document.activeElement
    const r = a.getBoundingClientRect()
    const root = document.querySelector('.ssg-root').getBoundingClientRect()
    // 中央ペインの見える範囲(左右の固定列を除く)
    const left = [...document.querySelectorAll('.ssg-header-filter-cell')].filter((c) => getComputedStyle(c).position === 'sticky')
    const center = document.querySelector('.ssg-header-filter-row')
    return { key: a.closest('[data-ssg-header-filter-key]')?.getAttribute('data-ssg-header-filter-key'), l: Math.round(r.left), r: Math.round(r.right), rootL: Math.round(root.left), rootR: Math.round(root.right) }
  })
  await page.locator('.ssg-body-cell[data-ssg-col-key=id]').first().click()
  await page.keyboard.press('ArrowUp')
  for (let i = 0; i < 8; i++) {
    const v = await vis()
    const hit = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === a || a.contains(e) ? 'visible' : `covered by ${e?.className?.split?.(' ')[0]}` })
    console.log(`  欄[${v.key}] x=${v.l}..${v.r} (grid ${v.rootL}..${v.rootR}) ${hit}`)
    await page.screenshot({ path: `../shots/t6-tab${i}-${label}.png`, clip: { x: 0, y: 90, width: 760, height: 200 } })
    await page.keyboard.press('Tab')
    const a = await active(page)
    if (!a.hf) { console.log('  → 表へ', JSON.stringify(a)); break }
  }
  // 欄に打ちかけのまま横に流す
  await (await filterInput(page, 'memo')).click()
  await page.keyboard.type('出張')
  await page.mouse.move(400, 400)
  await page.mouse.wheel(600, 0)
  await page.waitForTimeout(500)
  const a1 = await active(page)
  console.log('打ちかけのまま横に流す: focus', JSON.stringify(a1), '記述子', JSON.stringify((await state(page)).columnFilters.memo ?? null))
  await page.screenshot({ path: `../shots/t6-hscroll-${label}.png`, clip: { x: 0, y: 90, width: 760, height: 300 } })
  // 縦に流しても欄は残る
  await page.mouse.wheel(0, 3000)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `../shots/t6-vscroll-${label}.png`, clip: { x: 0, y: 90, width: 760, height: 300 } })
  console.log('縦に流す: focus', JSON.stringify(await active(page)))
  // ↓ で表へ(流した後)
  await (await filterInput(page, 'owner')).click()
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(300)
  const ac = await page.evaluate(() => { const ad = document.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant'); const e = ad && document.getElementById(ad); return e ? { row: e.closest('[role=row]').getAttribute('aria-rowindex'), key: e.getAttribute('data-ssg-col-key'), top: Math.round(e.getBoundingClientRect().top) } : null })
  console.log('縦に流した後 ↓:', JSON.stringify(ac))
  await page.screenshot({ path: `../shots/t6-down-after-scroll-${label}.png`, clip: { x: 0, y: 90, width: 760, height: 300 } })
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
