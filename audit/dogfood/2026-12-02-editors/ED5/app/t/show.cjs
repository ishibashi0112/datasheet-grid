// B: <Show> で編集中の表を外す・戻す。ハンドルの ref。
const { open, shot, clickCell, rowOf } = require('./lib.cjs')
const q = process.argv[2] || ''
const tag = q.includes('store') ? 'store' : 'signal'
;(async () => {
  const { browser, page, logs } = await open(q)
  const out = []
  const toggleBtn = async () => { const b = await page.locator('[data-testid="toggle"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400) }
  const hideShow = async () => { await toggleBtn(); const gone = await page.locator('.ssg-root').count(); await toggleBtn(); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300); return gone }
  const init = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows().slice(0, 30))))
  const I = (id) => init.find((r) => r.id === id)
  // 先に 1 セル直して未保存にする
  await clickCell(page, 'b9', 'title'); await page.keyboard.type('XYZ'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  // 並び替えの状態(ヘッダーを押す)
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'no', direction: 'asc' }] }))
  const oldHandle = await page.evaluateHandle(() => window.__grid)
  out.push('changes before hide: ' + JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return [c.rowCount, c.cellCount] })))
  // T1 text
  await clickCell(page, 'b1', 'title'); await page.keyboard.type('会議A'); await page.waitForTimeout(100)
  let gone = await hideShow()
  out.push(`T1 text (mouse hide while typing): gone=${gone} title=${JSON.stringify((await rowOf(page, 'b1')).title)} (was ${I('b1').title})`)
  out.push('   changes after re-show: ' + JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return [c.rowCount, c.cellCount, c.rows.map((r) => r.rowKey)] })))
  out.push('   status text: ' + (await page.locator('.toolbar .status').first().textContent()))
  out.push('   state after re-show: ' + JSON.stringify(await page.evaluate(() => window.__grid.getState().sort)))
  // T2 multi
  await clickCell(page, 'b2', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
  gone = await hideShow()
  out.push(`T2 multi (mouse hide with toggled option): attendees=${JSON.stringify((await rowOf(page, 'b2')).attendees)} (was ${JSON.stringify(I('b2').attendees)})`)
  // T3 time list
  await clickCell(page, 'b3', 'start'); await page.keyboard.type('1030'); await page.waitForTimeout(100)
  gone = await hideShow()
  out.push(`T3 time (mouse hide while typing 1030): start=${(await rowOf(page, 'b3')).start} (was ${I('b3').start})`)
  // T4 datetime: カレンダーで日を押した後
  await clickCell(page, 'b1', 'detail'); await page.keyboard.press('F2'); await page.waitForTimeout(400)
  { const d = await page.locator('.ssg-dp-day[aria-label="2026-12-28"]').first().boundingBox(); await page.mouse.click(d.x + 5, d.y + 5); await page.waitForTimeout(150) }
  gone = await hideShow()
  out.push(`T4 datetime (day clicked, then hide): detail=${(await rowOf(page, 'b1')).detail} (was ${I('b1').detail})`)
  // T5 プログラムで外す(キーボードのショートカットの想定)
  await clickCell(page, 'b4', 'title'); await page.keyboard.type('ABC'); await page.waitForTimeout(100)
  await page.evaluate(() => window.__setVisible(false)); await page.waitForTimeout(300)
  await page.evaluate(() => window.__setVisible(true)); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  out.push(`T5 text (programmatic hide): title=${(await rowOf(page, 'b4')).title} (was ${I('b4').title})`)
  await clickCell(page, 'b5', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('Space'); await page.waitForTimeout(100)
  await page.evaluate(() => window.__setVisible(false)); await page.waitForTimeout(300)
  out.push('   focus after programmatic hide: ' + await page.evaluate(() => document.activeElement && document.activeElement.tagName))
  await page.evaluate(() => window.__setVisible(true)); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  out.push(`T5b multi (programmatic hide): equipment=${JSON.stringify((await rowOf(page, 'b5')).equipment)} (was ${JSON.stringify(I('b5').equipment)})`)
  // T6 古いハンドル
  const oldRes = await oldHandle.evaluate((h) => { const s = h.getState(); const r = h.startEditing(0, 1); const c = h.getChanges(); return { sort: s.sort, startEditing: r, changes: c.rowCount, sameAsNew: h === window.__grid } })
  out.push('T6 old handle after remount: ' + JSON.stringify(oldRes))
  // 新しいハンドルで編集できる
  const ok = await page.evaluate(() => window.__grid.startEditing(window.__grid.getViewRowIndex('b6'), window.__grid.getColIndex('title')))
  await page.waitForTimeout(200)
  await page.keyboard.press('Control+a'); await page.keyboard.type('新ハンドル'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  out.push(`T7 new handle startEditing=${ok} title=${(await rowOf(page, 'b6')).title}`)
  // 外した後に Ctrl+Z で戻せるか(履歴は消える想定)
  await clickCell(page, 'b10', 'title'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  out.push(`T8 undo after remount: b6.title=${(await rowOf(page, 'b6')).title} b1.title=${(await rowOf(page, 'b1')).title}`)
  await shot(page, `show-after-${tag}`)
  console.log('=== ' + tag + '\n' + out.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !/^  (in|at) /.test(l)).map((l) => l.slice(0, 400)).join('\n'))
  await browser.close()
})()
