// <Show> で表を出し入れ(置換の段を開いたまま / すべて置換の途中)とハンドルの ref
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
const rowsN = process.argv[4] || '5000'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&rows=${rowsN}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const initial = await app(() => window.__app.rows())
  const changed = async () => { const now = await app(() => window.__app.rows()); let n = 0; for (let i = 0; i < now.length; i++) if (now[i].memo !== initial[i].memo) n++; return n }
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h')
  await page.keyboard.type('旧本社')
  await page.waitForTimeout(400)
  await page.click('input[aria-label="置換後の文字"]')
  await page.keyboard.type('新本社')
  await page.keyboard.press('Enter') // 1 件置換
  await page.waitForTimeout(300)
  console.log('1 件置換後: 未保存', await page.textContent('[data-testid=unsaved]'), '変わった行', await changed())
  await app(() => { window.__oldGrid = window.__app.grid() })
  await page.click('[data-testid=toggle-grid]')
  await page.waitForTimeout(400)
  console.log('隠した: 未保存', await page.textContent('[data-testid=unsaved]'), '検索バー', await app(() => !!document.querySelector('.ssg-find-bar')), 'findState', JSON.stringify(await app(() => window.__app.findState())))
  console.log('  古いハンドル getChanges', await app(() => window.__oldGrid.getChanges().rowCount), 'replaceNext', JSON.stringify(await app(() => window.__oldGrid.replaceNext('X'))), 'replaceAll', JSON.stringify(await app(async () => await window.__oldGrid.replaceAll('X'))), 'openFind', await app(() => { try { window.__oldGrid.openFind({ query: 'a', replace: true }); return 'ok' } catch (e) { return e.message } }))
  console.log('  変わった行', await changed())
  await page.click('[data-testid=toggle-grid]')
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(400)
  console.log('出した: 検索バー', await app(() => !!document.querySelector('.ssg-find-bar')), 'ハンドルは新しい', await app(() => window.__app.grid() !== window.__oldGrid), '未保存', await app(() => window.__app.grid().getChanges().rowCount))
  // 新しいハンドルで openFind + replaceAll
  const r = await app(async () => { const g = window.__app.grid(); g.openFind({ query: '旧本社', replace: true }); return await g.replaceAll('新本社') })
  console.log('新しいハンドルで replaceAll', JSON.stringify(r), '変わった行', await changed(), '未保存', await app(() => window.__app.grid().getChanges().rowCount))
  await shot(page, `show-${mode}-1`)
  // すべて置換の途中で隠す
  await app(() => window.__app.grid().undo())
  await page.waitForTimeout(300)
  console.log('undo 後 変わった行', await changed())
  const n0 = await app(() => window.__app.rowsChangeCount())
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")')
  await page.click('[data-testid=toggle-grid]')
  await page.waitForTimeout(1500)
  console.log('途中で隠した: onRowsChange +', (await app(() => window.__app.rowsChangeCount())) - n0, '変わった行', await changed(), '未保存表示', await page.textContent('[data-testid=unsaved]'))
  await page.click('[data-testid=toggle-grid]')
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(300)
  // handle.replaceAll の途中で隠す
  const p = app(async () => { const g = window.__app.grid(); g.openFind({ query: '本社', replace: true }); const pr = g.replaceAll('本店'); document.querySelector('[data-testid=toggle-grid]').click(); try { return JSON.stringify(await Promise.race([pr, new Promise((r) => setTimeout(() => r('3 秒で決着せず'), 3000))])) } catch (e) { return 'reject ' + e.message } })
  console.log('replaceAll の途中で外した Promise', await p)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE') && !l.includes('React DevTools')).join('\n').slice(0, 4000))
  await browser.close()
})()
