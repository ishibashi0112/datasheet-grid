// 選択の列(部署・状態)、読み取り専用・日付・数値の当たり、空の置換、大文字小文字
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
function diff(a, b) {
  const out = []
  for (let i = 0; i < a.length; i++) for (const k of Object.keys(a[i])) if (a[i][k] !== b[i][k]) out.push({ id: a[i].id, k, from: a[i][k], to: b[i][k] })
  return out
}
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const initial = await app(() => window.__app.rows())
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h')
  const run = async (q, r, label) => {
    await page.click('input[aria-label="検索文字列"]', { clickCount: 3 })
    await page.keyboard.press('Control+a')
    if (q) await page.keyboard.type(q); else await page.keyboard.press('Delete')
    await page.waitForTimeout(500)
    const count = await page.textContent('.ssg-find-bar-count')
    await page.click('input[aria-label="置換後の文字"]')
    await page.keyboard.press('Control+a')
    if (r) await page.keyboard.type(r); else await page.keyboard.press('Delete')
    const btns = await app(() => [...document.querySelectorAll('.ssg-find-bar-text-btn')].map((b) => b.textContent + ':' + (b.disabled ? '無効' : '有効')).join(' '))
    const before = await app(() => window.__app.rows())
    const n0 = await app(() => window.__app.rowsChangeCount())
    const all = page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' })
    if (await all.isEnabled()) {
      await all.click()
      await page.waitForFunction(() => !/置換中/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 10000 })
      await page.waitForTimeout(400)
    }
    const after = await app(() => window.__app.rows())
    const d = diff(before, after)
    const byKey = {}
    for (const x of d) byKey[x.k] = (byKey[x.k] || 0) + 1
    console.log(`[${label}] 「${q}」→「${r}」 件数 ${count} ボタン ${btns} → onRowsChange +${(await app(() => window.__app.rowsChangeCount())) - n0} 変わったセル ${JSON.stringify(byKey)} 例 ${JSON.stringify(d.slice(0, 2))} 知らせ「${await page.textContent('.ssg-find-bar-message')}」 残り ${await page.textContent('.ssg-find-bar-count')}`)
    return d
  }
  const gaCount = initial.filter((r) => r.dept === 'ga').length
  console.log('総務部の行', gaCount)
  let d = await run('総務部', '管理部', '選択: 候補の名前')
  console.log('  値が mgmt になったか', d.every((x) => x.k === 'dept' && x.from === 'ga' && x.to === 'mgmt'))
  await shot(page, `sel-${mode}-1`)
  await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
  console.log('  元に戻す後の差', diff(initial, await app(() => window.__app.rows())).length)
  await run('総務部', '総務課', '選択: 候補に無い名前')
  await run('総務', '管理', '選択: 部分(総務部→管理部)')
  await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
  await run('ga', 'mgmt', '選択: 値の文字で探す')
  await run('延滞', '貸出中', '状態チップ')
  await shot(page, `sel-${mode}-2-chips`)
  await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
  await run('PC-0', 'PC-1', '読み取り専用の列だけ')
  await run('2026-0', '2027-0', '日付の列だけ')
  await run('L-0000', 'X', '固定・読み取り専用')
  await run('(株)', '', '空へ置換')
  await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
  await run('wi-fi', 'Wi-Fi 6', '大文字小文字')
  await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
  await run('本社', '本社', '同じ文字に置換')
  await run('ThinkPad', 'ThinkPad', '同じ')
  console.log('最後の差(初期と)', diff(initial, await app(() => window.__app.rows())).length, 'getChanges', JSON.stringify(await app(() => { const c = window.__app.grid().getChanges(); return [c.rowCount, c.cellCount] })))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
