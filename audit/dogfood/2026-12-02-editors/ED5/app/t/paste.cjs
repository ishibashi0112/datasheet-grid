// A: コピー・貼り付け・フィルハンドル・Ctrl+D・Ctrl+;・Delete・切り取り
const { open, shot, clickCell, rowOf, checkVisible } = require('./lib.cjs')
const q = process.argv[2] || ''
const tag = q.includes('store') ? 'store' : 'signal'
;(async () => {
  const { browser, page, logs } = await open(q, { width: Number(process.env.W || 1400) })
  const initial = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  const out = [], fails = []
  const clip = () => page.evaluate(() => navigator.clipboard.readText())
  const setClip = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t)
  const eq = (label, a, e) => { const A = JSON.stringify(a), E = JSON.stringify(e); if (A !== E) fails.push(`${label}: exp=${E} act=${A}`); else out.push(`ok ${label} ${A}`) }
  let probeN = 0
  const probe = async (after) => {
    if (!process.env.PROBE) return
    const src = 'b' + (60 + probeN * 2), dst = 'b' + (61 + probeN * 2); probeN++
    const s0 = (await rowOf(page, src)).title
    await clickCell(page, src, 'title'); await page.keyboard.press('Control+x'); await page.waitForTimeout(150)
    await clickCell(page, dst, 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
    const d1 = (await rowOf(page, dst)).title
    out.push('PROBE after ' + after + ': ' + (d1 === s0 ? 'ok' : 'NG') + ' (clip ' + JSON.stringify(await clip()) + ')')
  }
  const step = async (name, fn) => { try { await fn() } catch (e) { fails.push(name + ' EXC ' + e.message.split('\n')[0]); await page.keyboard.press('Escape') }; await probe(name) }
  const paste = async (id, col, text) => { await setClip(text); await clickCell(page, id, col); await page.keyboard.press('Control+v'); await page.waitForTimeout(300) }

  await step('P1 copy multi', async () => { await clickCell(page, 'b1', 'attendees'); await page.keyboard.press('Control+c'); await page.waitForTimeout(150); eq('P1 copy attendees', await clip(), initial[0].attendees.join('、')) })
  await step('P1b copy datetime', async () => { await clickCell(page, 'b1', 'createdAt'); await page.keyboard.press('Control+c'); await page.waitForTimeout(150); eq('P1b copy createdAt', await clip(), initial[0].createdAt.replace('T', ' ')) })
  await step('P1c copy detail datetime', async () => { await clickCell(page, 'b1', 'detail'); await page.keyboard.press('Control+c'); await page.waitForTimeout(150); eq('P1c copy detail(仮押さえ)', await clip(), initial[0].detail.replace('T', ' ')) })
  await step('P1d copy range', async () => {
    await clickCell(page, 'b1', 'start'); await page.keyboard.down('Shift'); await clickCell(page, 'b3', 'equipment'); await page.keyboard.up('Shift')
    await page.keyboard.press('Control+c'); await page.waitForTimeout(150)
    const t = await clip(); out.push('P1d range TSV:\n' + t)
  })
  await step('P2 paste labels', async () => { await paste('b3', 'attendees', '佐藤 太郎、鈴木 花子'); eq('P2', (await rowOf(page, 'b3')).attendees, ['u001', 'u022']) })
  await step('P2b paste unknown + order', async () => { await paste('b4', 'attendees', '鈴木 花子, 不明な人 ，佐藤 太郎'); eq('P2b', (await rowOf(page, 'b4')).attendees, ['u001', 'u022', '不明な人']) })
  await step('P2c paste equipment values', async () => { await paste('b4', 'equipment', 'mic、projector'); eq('P2c', (await rowOf(page, 'b4')).equipment, ['projector', 'mic']) })
  await step('P2d paste empty', async () => { await paste('b4', 'equipment', ''); eq('P2d', (await rowOf(page, 'b4')).equipment, []) })
  await step('P3 paste time', async () => {
    await paste('b3', 'start', '9:30:00'); eq('P3 9:30:00', (await rowOf(page, 'b3')).start, '09:30')
    await paste('b3', 'end', '9:30 PM'); eq('P3 9:30 PM', (await rowOf(page, 'b3')).end, '21:30')
    await paste('b5', 'start', '９時１５分'); eq('P3 全角 9時15分', (await rowOf(page, 'b5')).start, '09:15')
    await paste('b5', 'end', '930'); eq('P3 930 raw', (await rowOf(page, 'b5')).end, '930')
    await clickCell(page, 'b5', 'end'); await page.waitForTimeout(100)
    const cellHtml = await page.locator('.ssg-body-row[data-row-key="b5"] [data-ssg-col-key="end"]').first().innerHTML(); out.push('P3 cell for raw 930: ' + cellHtml.slice(0, 200))
  })
  await step('P4 paste datetime', async () => {
    await paste('b3', 'createdAt', '2026/12/5 9:30'); eq('P4', (await rowOf(page, 'b3')).createdAt, '2026-12-05T09:30')
    await paste('b4', 'createdAt', '2026-12-06'); eq('P4 date only', (await rowOf(page, 'b4')).createdAt, '2026-12-06T00:00')
    await paste('b5', 'createdAt', '12/7 10:00'); out.push('P4 12/7 10:00 → ' + JSON.stringify((await rowOf(page, 'b5')).createdAt))
    await paste('b6', 'createdAt', '2026-12-05T09:30:00+09:00'); out.push('P4 tz → ' + JSON.stringify((await rowOf(page, 'b6')).createdAt))
  })
  await step('P5 paste TSV into detail across kinds', async () => {
    // b1 仮押さえ / b2 片付け / b3 来客 / b4 片付け / b5 下見 / b6 下見 / b7 下見 / b8 下見
    await paste('b1', 'detail', ['2026/12/24 10:00', '18:45', '受付案内、駐車場', '19:15', '2026/12/30', '2026-12-31', '不正', ''].join('\n'))
    const got = []
    for (const id of ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8']) got.push((await rowOf(page, id)).detail)
    eq('P5', got, ['2026-12-24T10:00', '18:45', ['reception', 'parking'], '19:15', '2026-12-30', '2026-12-31', '不正', null])
    await shot(page, `p5-detail-${tag}`)
  })
  await step('P5b paste into checkbox/number rows', async () => {
    // b23 定例(checkbox) / b25 弁当(number)
    await paste('b23', 'detail', 'TRUE'); eq('P5b checkbox TRUE', (await rowOf(page, 'b23')).detail, true)
    await paste('b25', 'detail', '１２'); eq('P5b number 全角', (await rowOf(page, 'b25')).detail, 12)
    await paste('b25', 'detail', 'abc'); out.push('P5b number abc → ' + JSON.stringify((await rowOf(page, 'b25')).detail))
    const inv = await page.evaluate(() => window.__grid.getInvalidCells().filter((c) => c.rowKey === 'b25'))
    out.push('P5b invalid b25: ' + JSON.stringify(inv))
  })
  await step('P6 in-grid copy/paste arrays not shared', async () => {
    await clickCell(page, 'b1', 'attendees'); await page.keyboard.down('Shift'); await clickCell(page, 'b2', 'equipment'); await page.keyboard.up('Shift')
    await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
    await clickCell(page, 'b10', 'attendees'); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
    const r1 = await rowOf(page, 'b1'), r10 = await rowOf(page, 'b10'), r2 = await rowOf(page, 'b2'), r11 = await rowOf(page, 'b11')
    eq('P6 b10 attendees', r10.attendees, r1.attendees); eq('P6 b10 equipment', r10.equipment, r1.equipment)
    eq('P6 b11 attendees', r11.attendees, r2.attendees); eq('P6 b11 equipment', r11.equipment, r2.equipment)
    const shared = await page.evaluate(() => { const rs = window.__rows(); const a = rs.find((r) => r.id === 'b1'), b = rs.find((r) => r.id === 'b10'); return a.attendees === b.attendees || a.equipment === b.equipment })
    out.push('P6 arrays shared (same reference) between b1 and b10: ' + shared)
    // b10 だけ直す
    await clickCell(page, 'b10', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('Home'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    eq('P6 b1 equipment unchanged', (await rowOf(page, 'b1')).equipment, r1.equipment)
  })
  await step('P7 fill handle arrays', async () => {
    await clickCell(page, 'b12', 'equipment')
    const src = (await rowOf(page, 'b12')).equipment
    const h = page.locator('.ssg-fill-handle').first(); const hb = await h.boundingBox()
    if (!hb) throw new Error('no fill handle')
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down()
    await page.mouse.move(hb.x + hb.width / 2, hb.y + 36 * 3 + 10, { steps: 8 }); await page.waitForTimeout(100)
    await shot(page, `p7-fill-${tag}`)
    await page.mouse.up(); await page.waitForTimeout(300)
    for (const id of ['b13', 'b14', 'b15']) eq('P7 fill ' + id, (await rowOf(page, id)).equipment, src)
    const shared = await page.evaluate(() => { const rs = window.__rows(); const a = rs.find((r) => r.id === 'b13'), b = rs.find((r) => r.id === 'b14'); return a.equipment === b.equipment })
    out.push('P7 fill arrays shared: ' + shared)
    await clickCell(page, 'b14', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    await page.keyboard.press('End'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    eq('P7 b13 unchanged after b14 edit', (await rowOf(page, 'b13')).equipment, src)
    eq('P7 b15 unchanged after b14 edit', (await rowOf(page, 'b15')).equipment, src)
  })
  await step('P7b fill handle time series', async () => {
    await clickCell(page, 'b16', 'start'); await page.keyboard.down('Shift'); await clickCell(page, 'b17', 'start'); await page.keyboard.up('Shift')
    const a = (await rowOf(page, 'b16')).start, b = (await rowOf(page, 'b17')).start
    const h = page.locator('.ssg-fill-handle').first(); const hb = await h.boundingBox()
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down()
    await page.mouse.move(hb.x + hb.width / 2, hb.y + 36 * 2 + 10, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300)
    out.push(`P7b fill time ${a},${b} → ${(await rowOf(page, 'b18')).start},${(await rowOf(page, 'b19')).start}`)
    await clickCell(page, 'b16', 'createdAt')
    const c = (await rowOf(page, 'b16')).createdAt
    const h2 = page.locator('.ssg-fill-handle').first(); const hb2 = await h2.boundingBox()
    await page.mouse.move(hb2.x + hb2.width / 2, hb2.y + hb2.height / 2); await page.mouse.down()
    await page.mouse.move(hb2.x + hb2.width / 2, hb2.y + 36 * 2 + 10, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300)
    out.push(`P7b fill datetime ${c} → ${(await rowOf(page, 'b17')).createdAt},${(await rowOf(page, 'b18')).createdAt}`)
  })
  await step('P8 Ctrl+D', async () => {
    await clickCell(page, 'b20', 'attendees'); await page.keyboard.down('Shift'); await clickCell(page, 'b23', 'attendees'); await page.keyboard.up('Shift')
    const src = (await rowOf(page, 'b20')).attendees
    await page.keyboard.press('Control+d'); await page.waitForTimeout(300)
    for (const id of ['b21', 'b22', 'b23']) eq('P8 ctrl+d ' + id, (await rowOf(page, id)).attendees, src)
    const shared = await page.evaluate(() => { const rs = window.__rows(); const a = rs.find((r) => r.id === 'b21'), b = rs.find((r) => r.id === 'b22'); return a.attendees === b.attendees })
    out.push('P8 ctrl+d arrays shared: ' + shared)
  })
  await step('P9 Ctrl+;', async () => {
    await clickCell(page, 'b24', 'date'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 date', (await rowOf(page, 'b24')).date, '2026-12-02')
    await clickCell(page, 'b24', 'createdAt'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 datetime', (await rowOf(page, 'b24')).createdAt, '2026-12-02T00:00')
    const before = (await rowOf(page, 'b24')).start
    await clickCell(page, 'b24', 'start'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 time untouched', (await rowOf(page, 'b24')).start, before)
    // 詳細の 下見(date) と 仮押さえ(datetime)
    await clickCell(page, 'b20', 'detail'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 detail date row', (await rowOf(page, 'b20')).detail, '2026-12-02')
    await clickCell(page, 'b18', 'detail'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 detail datetime row (defaultTime 17:00)', (await rowOf(page, 'b18')).detail, '2026-12-02T17:00')
    const b22 = (await rowOf(page, 'b22')).detail
    await clickCell(page, 'b22', 'detail'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250); eq('P9 detail time row untouched', (await rowOf(page, 'b22')).detail, b22)
  })
  await step('P10 Delete', async () => {
    await clickCell(page, 'b26', 'attendees'); await page.keyboard.press('Delete'); await page.waitForTimeout(200); eq('P10 multi', (await rowOf(page, 'b26')).attendees, [])
    await clickCell(page, 'b27', 'detail', { dx: 150 }); await page.keyboard.press('Delete'); await page.waitForTimeout(200); eq('P10 checkbox row', (await rowOf(page, 'b27')).detail, false)
    await clickCell(page, 'b26', 'start'); await page.keyboard.press('Delete'); await page.waitForTimeout(200); eq('P10 time', (await rowOf(page, 'b26')).start, null)
    await clickCell(page, 'b28', 'detail'); await page.keyboard.press('Delete'); await page.waitForTimeout(200); eq('P10 detail 来客 multi row', (await rowOf(page, 'b28')).detail, [])
    await clickCell(page, 'b29', 'detail'); await page.keyboard.press('Delete'); await page.waitForTimeout(200); eq('P10 detail 片付け time row', (await rowOf(page, 'b29')).detail, null)
  })
  await step('P11 cut/paste', async () => {
    const src = (await rowOf(page, 'b30')).attendees
    await clickCell(page, 'b30', 'attendees'); await page.keyboard.press('Control+x'); await page.waitForTimeout(150)
    out.push('P11 clip after ctrl+x: ' + JSON.stringify(await clip()) + ' active=' + JSON.stringify(await page.evaluate(() => { const g = window.__grid; return g.getActiveCell ? g.getActiveCell() : null })))
    await shot(page, `p11-cut-${tag}`)
    const before11 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    await clickCell(page, 'b32', 'attendees')
    out.push('P11 active before paste: ' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())) + ' focus=' + await page.evaluate(() => document.activeElement && (document.activeElement.className || document.activeElement.tagName)))
    await shot(page, `p11-before-paste-${tag}`)
    await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
    const after11 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    out.push('P11 rows changed by paste: ' + JSON.stringify(after11.filter((r, i) => JSON.stringify(r) !== JSON.stringify(before11[i])).map((r) => r.id)))
    eq('P11 dest', (await rowOf(page, 'b32')).attendees, src); eq('P11 src cleared', (await rowOf(page, 'b30')).attendees, [])
  })
  // 元に戻す(全部)
  await step('U undo all', async () => {
    await clickCell(page, 'b40', 'title')
    for (let i = 0; i < 80; i++) { await page.keyboard.press('Control+z'); await page.waitForTimeout(30) }
    await page.waitForTimeout(300)
    const now = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    const d = []; for (let i = 0; i < now.length; i++) if (JSON.stringify(now[i]) !== JSON.stringify(initial[i])) d.push(now[i].id + ' ' + JSON.stringify(now[i]) + ' vs ' + JSON.stringify(initial[i]))
    if (d.length) fails.push('undo all mismatch:\n  ' + d.slice(0, 5).join('\n  ')); else out.push('ok undo all back to initial')
    const ch = await page.evaluate(() => window.__grid.getChanges()); out.push('changes after undo all: ' + ch.rowCount)
  })
  const cv = await checkVisible(page); if (cv.bad.length) fails.push('checkVisible ' + cv.bad.join(';'))
  console.log('=== ' + tag); console.log(out.join('\n')); console.log('FAILS (' + fails.length + ')\n' + fails.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !/UNSTABLE_LIST|^  (in|at) /.test(l)).map((l) => l.slice(0, 300)).join('\n'))
  await browser.close()
})()
