// 普段の作業の流れ: 何行も直す → 保存(20% 失敗・遅延 500〜1500ms)→ 待つ間にも直す → 失敗したら直して再保存
const { open, checkMarks, clickCell, typeInCell } = require('./helpers.cjs')
;(async () => {
  const seed = Number(process.argv[2] || 1)
  let s = seed
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const { browser, page, logs } = await open({ query: '?fail=0.2' })
  const initial = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  const keys = initial.filter((r) => r.kind === 'item').slice(0, 30).map((r) => r.id)
  const saveBtn = page.locator('.toolbar button').first()
  let mismatches = 0
  for (let step = 0; step < 40; step++) {
    const k = keys[Math.floor(rnd() * keys.length)]
    const op = rnd()
    if (op < 0.35) await typeInCell(page, k, 'pressure', String(Math.floor(rnd() * 500)))
    else if (op < 0.5) await typeInCell(page, k, 'equipment', '設備' + Math.floor(rnd() * 5))
    else if (op < 0.6) {
      const btn = page.locator(`main .ssg-body-row[data-row-key="${k}"] button.status-done`).first()
      if (await btn.count()) { await clickCell(page, k, 'status'); await btn.click() }
    } else if (op < 0.7) { await clickCell(page, k, 'abnormal'); await page.keyboard.press('Space') }
    else if (op < 0.78) { await page.keyboard.press('Control+z') }
    else if (op < 0.83) { await page.keyboard.press('Control+y') }
    else {
      if (await saveBtn.isEnabled()) await saveBtn.click()
    }
    await page.waitForTimeout(80 + rnd() * 300)
    const m = await checkMarks(page)
    if (m.extra.length || m.missing.length) { mismatches++; console.log('mark mismatch', step, JSON.stringify(m)) }
  }
  // 最後は成功するまで保存
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(1700)
    const n = await page.evaluate(() => window.__grid.getChanges().rowCount)
    if (n === 0) break
    if (await saveBtn.isEnabled()) await saveBtn.click()
  }
  await page.waitForTimeout(1700)
  const result = await page.evaluate((initial) => {
    const now = window.__rows()
    const saved = window.__server.saved
    const bad = []
    const cols = ['equipment', 'pressure', 'status', 'abnormal']
    for (const r of now) {
      if (r.kind !== 'item') continue
      const o = initial.find((x) => x.id === r.id)
      for (const c of cols) {
        const sv = saved.get(r.id)
        const serverVal = sv && c in sv ? sv[c] : o[c]
        if (!Object.is(serverVal, r[c])) bad.push(`${r.id}.${c}: grid=${JSON.stringify(r[c])} server=${JSON.stringify(serverVal)}`)
      }
    }
    return { pending: window.__grid.getChanges().rowCount, bad, saves: window.__server.log.map((l) => (l.ok ? 'ok' : 'NG') + l.payload.length).join(' ') }
  }, initial)
  console.log('seed', seed, 'mark mismatches', mismatches, JSON.stringify(result))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
