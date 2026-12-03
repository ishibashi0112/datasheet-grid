// 保存の途中で置換する / store を直接書き換える
const fs = require('fs')
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/verify.js', 'utf8') })
  const app = (fn, arg) => page.evaluate(fn, arg)
  const chg = () => app(() => { const c = window.__app.grid().getChanges(); return c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('+')}`).join(',') })
  // 1) 「(株)」→「株式会社」をすべて置換 → 保存を押す → 保存の 600ms の間に「ケース付き」→「ケースあり」をすべて置換、さらに行 8 のメモ(送った中身)を置換し直す
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h'); await page.keyboard.type('(株)'); await page.waitForTimeout(300)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('株式会社')
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(500)
  const sent = await app(() => window.__app.grid().getChanges().cellCount)
  console.log('保存の前の未保存セル', sent)
  await page.click('[data-testid=save]')
  await page.click('input[aria-label="検索文字列"]', { clickCount: 3 }); await page.keyboard.type('ケース付き'); await page.waitForTimeout(250)
  await page.click('input[aria-label="置換後の文字"]', { clickCount: 3 }); await page.keyboard.type('ケースあり')
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(100)
  // 行 8 のメモ(株式会社青葉システム…)をもう一度直す
  await page.click('input[aria-label="検索文字列"]', { clickCount: 3 }); await page.keyboard.type('株式会社青葉'); await page.waitForTimeout(250)
  await page.click('input[aria-label="置換後の文字"]', { clickCount: 3 }); await page.keyboard.type('株式会社あおば')
  await page.keyboard.press('Enter'); await page.waitForTimeout(100)
  const mid = await app(() => window.__app.rows().find((r) => r.id === 8).memo)
  await page.waitForTimeout(1000)
  console.log('保存の知らせ', await page.textContent('[data-testid=message]'))
  const after = await app(() => { const c = window.__app.grid().getChanges(); const keys = {}; for (const r of c.rows) for (const k of r.columnKeys) keys[k] = (keys[k] || 0) + 1; const r8 = c.rows.find((r) => r.rowKey === 8); return { rowCount: c.rowCount, cellCount: c.cellCount, r8: r8 ? { cols: r8.columnKeys, now: r8.row.memo, original: r8.original.memo } : null } })
  console.log('保存の後に残った未保存', JSON.stringify(after), '行 8 の今の値', mid)
  const srv8 = await app(() => window.__app.server.get(8).memo)
  console.log('サーバーの行 8', srv8, 'サーバーへ送ったセル', await app(() => window.__app.server.log().at(-1).payload.length))
  // 2) store を直接書き換え(store のときだけ)
  if (mode === 'store') {
    await page.click('input[aria-label="検索文字列"]', { clickCount: 3 }); await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
    const c0 = await page.textContent('.ssg-find-bar-count')
    await app(() => window.__app.mutateStore((rows) => { rows[0].memo = '旧本社 から直接'; rows[1].memo = '旧本社 も' }))
    await page.waitForTimeout(500)
    console.log('store を直接書き換え: 件数', c0, '→', await page.textContent('.ssg-find-bar-count'), JSON.stringify(await app(() => window.__verify('旧本社'))))
    await page.click('input[aria-label="置換後の文字"]', { clickCount: 3 }); await page.keyboard.type('新本社')
    await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(500)
    console.log('  すべて置換', await page.textContent('.ssg-find-bar-message'), '行 1', await app(() => window.__app.rows()[0].memo), JSON.stringify(await app(() => window.__verify(null))))
    // 置換の途中で store を直接書き換え
    await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
    const r = await app(async () => {
      const btn = [...document.querySelectorAll('.ssg-find-bar-text-btn')].find((b) => b.textContent === 'すべて置換')
      btn.click()
      window.__app.mutateStore((rows) => { rows[6].memo = 'その間に直した' })
      await new Promise((r) => setTimeout(r, 800))
      return { r6: window.__app.rows()[6].memo, msg: document.querySelector('.ssg-find-bar-message').textContent }
    })
    console.log('  置換の途中で store を直接書き換え', JSON.stringify(r))
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]')).join('\n').slice(0, 3000))
  await browser.close()
})()
