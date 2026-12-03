// S2: 各エディタで打って確定・元に戻す・やり直す。行の値を自分の控え(expected)と照らし合わせる。
const { open, shot, clickCell, rowOf, checkVisible } = require('./lib.cjs')
const q = process.argv[2] || ''
const tag = q.includes('store') ? 'store' : 'signal'
;(async () => {
  const { browser, page, logs } = await open(q)
  const initial = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  const expected = new Map(initial.map((r) => [r.id, JSON.parse(JSON.stringify(r))]))
  const fails = []
  const notes = []
  const set = (id, patch) => Object.assign(expected.get(id), patch)
  const check = async (label, id) => {
    const act = await rowOf(page, id)
    const exp = expected.get(id)
    const a = JSON.stringify(act), e = JSON.stringify(exp)
    if (a !== e) { fails.push(`${label}: ${id}\n   exp=${e}\n   act=${a}`); Object.assign(exp, act) /* 以降は実際の値に合わせる */ }
    else notes.push(`ok ${label}`)
  }
  const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(80) }
  const typeCommit = async (id, col, text, key = 'Enter') => {
    await clickCell(page, id, col)
    await page.keyboard.type(text, { delay: 20 })
    await page.waitForTimeout(150)
    await page.keyboard.press(key)
    await page.waitForTimeout(200)
  }
  const f2 = async (id, col) => { await clickCell(page, id, col); await page.keyboard.press('F2'); await page.waitForTimeout(400) }
  const clickSel = async (sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error('no ' + sel); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250) }
  const rc = () => page.evaluate(() => window.__rowsChangeLog.length)
  const step = async (name, fn) => { try { await fn() } catch (e) { fails.push(`${name}: EXCEPTION ${e.message}`); await esc(); await esc() } }

  // ---- 日付(カレンダー)
  await step('E1 date type 12/24', async () => { await typeCommit('b1', 'date', '12/24'); set('b1', { date: '2026-12-24' }); await check('E1', 'b1') })
  await step('E2 date click day', async () => { await f2('b1', 'date'); await clickSel('.ssg-dp-day[aria-label="2026-12-10"]'); set('b1', { date: '2026-12-10' }); await check('E2', 'b1') })
  await step('E3 date next month', async () => { await f2('b1', 'date'); await clickSel('.ssg-dp-nav-btn[aria-label="次へ"]'); await shot(page, `e3-nextmonth-${tag}`); await clickSel('.ssg-dp-day[aria-label="2027-01-15"]'); set('b1', { date: '2027-01-15' }); await check('E3', 'b1') })
  await step('E4 date today', async () => { await f2('b1', 'date'); await clickSel('.ssg-date-editor-popover button:has-text("今日")'); set('b1', { date: '2026-12-02' }); await check('E4', 'b1') })
  await step('E5 date clear', async () => { await f2('b1', 'date'); const btns = await page.locator('.ssg-date-editor-popover button').allTextContents(); notes.push('calendar buttons: ' + btns.filter((t) => !/^\d+$/.test(t)).join(',')); await clickSel('.ssg-date-editor-popover button:has-text("クリア")'); set('b1', { date: null }); await check('E5', 'b1') })
  await step('E6 date escape', async () => { await f2('b2', 'date'); await page.keyboard.type('1/1'); await esc(); await check('E6', 'b2') })
  await step('E6b date ArrowUp', async () => { await f2('b2', 'date'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); set('b2', { date: '2026-12-13' }); await check('E6b', 'b2') })

  // ---- 時刻の一覧
  await step('E7 start type 930', async () => { await typeCommit('b2', 'start', '930'); set('b2', { start: '09:30' }); await check('E7', 'b2') })
  await step('E8 start ArrowDown', async () => { await f2('b2', 'start'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); set('b2', { start: '09:45' }); await check('E8', 'b2') })
  await step('E9 start click option', async () => {
    await f2('b2', 'start')
    await shot(page, `e9-timelist-${tag}`)
    // 一覧の中の 10:00 を探す(見えていなければスクロール)
    const opt = page.locator('.ssg-date-editor-popover--times [role="option"]:text-is("10:00")')
    if (!(await opt.count())) await page.locator('.ssg-date-editor-popover--times .ssg-select-editor-scroller').evaluate((el) => (el.scrollTop += 28))
    await clickSel('.ssg-date-editor-popover--times [role="option"]:text-is("10:00")')
    set('b2', { start: '10:00' }); await check('E9', 'b2')
  })
  await step('E10 end before start', async () => {
    await typeCommit('b2', 'end', '9')
    set('b2', { end: '09:00' }); await check('E10', 'b2')
    const inv = await page.evaluate(() => window.__grid.getInvalidCells().map((c) => [c.rowKey, c.columnKey, c.message]))
    notes.push('invalid after E10: ' + JSON.stringify(inv))
    if (!inv.some((c) => c[0] === 'b2' && c[1] === 'end')) fails.push('E10: end before start not marked invalid ' + JSON.stringify(inv))
  })
  await step('E10b time unreadable', async () => {
    await clickCell(page, 'b2', 'end'); await page.keyboard.type('25時', { delay: 20 }); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await shot(page, `e10b-unreadable-${tag}`)
    const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    const msg = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => /時刻で入力/.test(e.textContent) && e.children.length === 0).map((e) => e.textContent))
    notes.push('E10b editing=' + editing + ' msg=' + JSON.stringify(msg))
    if (!editing || !msg.length) fails.push('E10b: unreadable time should keep editing with message: editing=' + editing + ' msg=' + JSON.stringify(msg))
    await esc(); await check('E10b', 'b2')
  })
  await step('E10c fix end', async () => { await typeCommit('b2', 'end', '11:15'); set('b2', { end: '11:15' }); await check('E10c', 'b2') })

  // ---- 参加者(複数選択 + 検索)
  await step('E11 attendees search', async () => {
    await clickCell(page, 'b2', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.type('さとう', { delay: 30 }); await page.waitForTimeout(300)
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100)
    const hl = await page.evaluate(() => { const a = document.activeElement.getAttribute('aria-activedescendant'); const el = a && document.getElementById(a); return el ? el.querySelector('.ssg-select-editor-option-label').textContent : null })
    await shot(page, `e11-search-${tag}`)
    await page.keyboard.press('Space'); await page.waitForTimeout(100)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    const people = await page.evaluate(() => window.__options.people)
    const v = people.find((p) => p.label === hl)?.value
    notes.push('E11 highlighted ' + hl + ' ' + v)
    set('b2', { attendees: [v] }); await check('E11', 'b2')
  })
  await step('E11b attendees add more (search space)', async () => {
    // 2 人目: 「すずき はなこ」は空白を含む。打った直後の Space は文字
    await clickCell(page, 'b2', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.type('鈴木 花', { delay: 30 }); await page.waitForTimeout(300)
    const labels = await page.locator('.ssg-select-editor-popover--multi .ssg-select-editor-option-label').allTextContents()
    notes.push('E11b list: ' + labels.slice(0, 5).join(','))
    const inputVal = await page.evaluate(() => document.activeElement.value)
    notes.push('E11b input value: ' + JSON.stringify(inputVal))
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
    await shot(page, `e11b-${tag}`)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    const people = await page.evaluate(() => window.__options.people)
    const cur = expected.get('b2').attendees
    const add = people.find((p) => p.label === labels[0])?.value
    const order = people.map((p) => p.value)
    set('b2', { attendees: order.filter((x) => cur.includes(x) || x === add) }); await check('E11b', 'b2')
  })
  await step('E12 chip remove x', async () => {
    await clickCell(page, 'b1', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await clickSel('.ssg-cell-editor .ssg-multi-select-chip-remove, .ssg-multi-select-editor-chips .ssg-multi-select-chip-remove')
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    set('b1', { attendees: expected.get('b1').attendees.slice(1) }); await check('E12', 'b1')
  })
  await step('E13 backspace then escape', async () => {
    await clickCell(page, 'b3', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('Backspace'); await page.waitForTimeout(100)
    await esc(); await check('E13', 'b3')
  })
  await step('E13b backspace then enter', async () => {
    await clickCell(page, 'b3', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('Backspace'); await page.waitForTimeout(100)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    set('b3', { attendees: expected.get('b3').attendees.slice(0, -1) }); await check('E13b', 'b3')
  })
  // ---- 設備(複数選択、検索なし)
  await step('E14 equipment typeahead+space', async () => {
    await clickCell(page, 'b4', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('Home'); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150)
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
    await shot(page, `e14-equipment-${tag}`)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    const cur = expected.get('b4').equipment
    const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
    const order = ['projector', 'whiteboard', 'tv', 'mic', 'cable', 'pointer']
    const next = toggle(toggle(cur, 'mic'), 'cable')
    set('b4', { equipment: order.filter((x) => next.includes(x)) }); await check('E14', 'b4')
  })
  await step('E14b equipment click toggles (no commit) then outside click commits', async () => {
    await clickCell(page, 'b4', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await clickSel('.ssg-select-editor-popover--multi [role="option"]:has-text("プロジェクター")')
    const still = await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover--multi'))
    notes.push('E14b popup still open after option click: ' + still)
    // ほかのセルを押す
    await clickCell(page, 'b6', 'title')
    await page.waitForTimeout(300)
    const cur = expected.get('b4').equipment
    const order = ['projector', 'whiteboard', 'tv', 'mic', 'cable', 'pointer']
    const next = cur.includes('projector') ? cur.filter((x) => x !== 'projector') : [...cur, 'projector']
    set('b4', { equipment: order.filter((x) => next.includes(x)) }); await check('E14b', 'b4')
  })
  // ---- 作成日時
  await step('E15 datetime type', async () => { await typeCommit('b2', 'createdAt', '12/5 9:30'); set('b2', { createdAt: '2026-12-05T09:30' }); await check('E15', 'b2') })
  await step('E15b datetime time only', async () => { await typeCommit('b2', 'createdAt', '13:15'); set('b2', { createdAt: '2026-12-05T13:15' }); await check('E15b', 'b2') })
  await step('E15c datetime date only', async () => { await typeCommit('b2', 'createdAt', '2026年12月24日'); set('b2', { createdAt: '2026-12-24T00:00' }); await check('E15c', 'b2') })
  await step('E15d datetime ArrowUp', async () => { await f2('b2', 'createdAt'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); set('b2', { createdAt: '2026-12-25T00:00' }); await check('E15d', 'b2') })

  // ---- 詳細(editorForRow)
  await step('E16 detail datetime timeInput', async () => {
    await f2('b1', 'detail')
    await clickSel('.ssg-dp-day[aria-label="2026-12-25"]')
    const still = await page.evaluate(() => !!document.querySelector('.ssg-date-editor-popover--calendar'))
    notes.push('E16 still editing after day click: ' + still)
    const ti = page.locator('.ssg-date-editor-popover input').first()
    const tb = await ti.boundingBox()
    await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2)
    await page.keyboard.press('Control+a'); await page.keyboard.type('18:30'); await page.waitForTimeout(100)
    await shot(page, `e16-timeinput-${tag}`)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    set('b1', { detail: '2026-12-25T18:30' }); await check('E16', 'b1')
  })
  await step('E17 detail checkbox space', async () => {
    await clickCell(page, 'b23', 'detail', { dx: 130 }); await page.keyboard.press('Space'); await page.waitForTimeout(250)
    set('b23', { detail: true }); await check('E17', 'b23')
  })
  await step('E17b detail checkbox click', async () => {
    const loc = page.locator('.ssg-body-row[data-row-key="b27"] [data-ssg-col-key="detail"] [role="checkbox"]')
    await clickCell(page, 'b27', 'detail', { dx: 130 })
    const b = await loc.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250)
    set('b27', { detail: false }); await check('E17b', 'b27')
  })
  await step('E18 detail number', async () => { await typeCommit('b13', 'detail', '25'); set('b13', { detail: 25 }); await check('E18', 'b13') })
  await step('E18b detail number max', async () => {
    await typeCommit('b13', 'detail', '150'); set('b13', { detail: 150 }); await check('E18b', 'b13')
    const inv = await page.evaluate(() => window.__grid.getInvalidCells().map((c) => [c.rowKey, c.columnKey, c.message]))
    if (!inv.some((c) => c[0] === 'b13' && c[1] === 'detail')) fails.push('E18b: number max not marked ' + JSON.stringify(inv)); else notes.push('E18b invalid ' + JSON.stringify(inv.find((c) => c[0] === 'b13')))
  })
  await step('E18c detail number fix', async () => { await typeCommit('b13', 'detail', '12'); set('b13', { detail: 12 }); await check('E18c', 'b13') })
  await step('E19 detail guests', async () => {
    await clickCell(page, 'b19', 'detail'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await shot(page, `e19-guest-${tag}`)
    await page.keyboard.press('Home'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    const cur = expected.get('b19').detail
    const order = ['reception', 'parking', 'badge', 'tea']
    const next = cur.includes('reception') ? cur.filter((x) => x !== 'reception') : [...cur, 'reception']
    set('b19', { detail: order.filter((x) => next.includes(x)) }); await check('E19', 'b19')
  })
  await step('E20 detail time', async () => { await typeCommit('b2', 'detail', '1830'); set('b2', { detail: '18:30' }); await check('E20', 'b2') })
  await step('E21 detail date calendar', async () => { await typeCommit('b5', 'detail', '12/31'); set('b5', { detail: '2026-12-31' }); await check('E21', 'b5') })
  await step('E21b detail online select', async () => {
    await clickCell(page, 'b11', 'detail'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    set('b11', { detail: 'teams' }); await check('E21b', 'b11')
  })
  await step('E21c detail text', async () => { await f2('b10', 'detail'); await page.keyboard.press('Control+a'); await page.keyboard.type('机の配置を変える'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); set('b10', { detail: '机の配置を変える' }); await check('E21c', 'b10') })

  // ---- 種別を変えて「詳細」のエディタが変わる
  await step('E22 change kind 弁当→定例', async () => {
    await clickCell(page, 'b13', 'kind'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    set('b13', { kind: '定例' }); await check('E22', 'b13')
    const html = await page.locator('.ssg-body-row[data-row-key="b13"] [data-ssg-col-key="detail"]').first().innerHTML()
    notes.push('E22 detail cell after kind change (value 12 under checkbox): ' + html.slice(0, 300))
    await shot(page, `e22-kindchange-${tag}`)
  })
  await step('E22b space on stale value', async () => {
    await clickCell(page, 'b13', 'detail', { dx: 130 }); await page.keyboard.press('Space'); await page.waitForTimeout(250)
    const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    notes.push('E22b editor open after Space: ' + editing)
    if (editing) await esc()
    await shot(page, `e22b-${tag}`)
    const r = await rowOf(page, 'b13'); notes.push('E22b after Space on numeric 12 under checkbox: ' + JSON.stringify(r.detail))
    Object.assign(expected.get('b13'), { detail: r.detail })
  })

  // ---- 元に戻す / やり直す
  const beforeUndo = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  await step('U1 undo all', async () => {
    await clickCell(page, 'b6', 'title')
    for (let i = 0; i < 60; i++) { await page.keyboard.press('Control+z'); await page.waitForTimeout(40) }
    await page.waitForTimeout(300)
    const now = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    const diffs = []
    for (let i = 0; i < initial.length; i++) if (JSON.stringify(now[i]) !== JSON.stringify(initial[i])) diffs.push(`${initial[i].id}: init=${JSON.stringify(initial[i])}\n   now=${JSON.stringify(now[i])}`)
    if (now.length !== initial.length) diffs.push('length ' + now.length)
    if (diffs.length) fails.push('U1 undo all → not back to initial:\n  ' + diffs.slice(0, 8).join('\n  '))
    else notes.push('ok U1 undo all back to initial')
    const ch = await page.evaluate(() => window.__grid.getChanges())
    notes.push('U1 getChanges after undo all: rowCount=' + ch.rowCount + ' cellCount=' + ch.cellCount)
    if (ch.rowCount !== 0) fails.push('U1 getChanges not empty after undo all: ' + JSON.stringify(ch.rows.map((r) => [r.rowKey, r.columnKeys])))
  })
  await step('U2 redo all', async () => {
    for (let i = 0; i < 60; i++) { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(40) }
    await page.waitForTimeout(300)
    const now = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    const diffs = []
    for (let i = 0; i < beforeUndo.length; i++) if (JSON.stringify(now[i]) !== JSON.stringify(beforeUndo[i])) diffs.push(`${beforeUndo[i].id}: before=${JSON.stringify(beforeUndo[i])}\n   now=${JSON.stringify(now[i])}`)
    if (diffs.length) fails.push('U2 redo all → not back to before-undo:\n  ' + diffs.slice(0, 8).join('\n  '))
    else notes.push('ok U2 redo all')
  })
  // 全体を控えと照らす(ほかの行に書いていないか)
  const final = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  let other = 0
  for (const r of final) { if (JSON.stringify(r) !== JSON.stringify(expected.get(r.id))) { other++; if (other < 5) fails.push('FINAL mismatch ' + r.id + '\n   exp=' + JSON.stringify(expected.get(r.id)) + '\n   act=' + JSON.stringify(r)) } }
  const ch = await page.evaluate(() => window.__grid.getChanges())
  notes.push('final getChanges: ' + JSON.stringify(ch.rows.map((r) => [r.rowKey, r.columnKeys])))
  const cv = await checkVisible(page)
  if (cv.bad.length) fails.push('checkVisible: ' + cv.bad.join('; '))
  console.log('=== ' + tag + ' onRowsChange calls: ' + (await rc()))
  console.log(notes.join('\n'))
  console.log('FAILS (' + fails.length + '):\n' + fails.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]')).join('\n'))
  require('fs').writeFileSync(require('path').resolve(__dirname, `../../edit-final-${tag}.json`), JSON.stringify({ final, changes: ch }, null, 1))
  await browser.close()
})()
