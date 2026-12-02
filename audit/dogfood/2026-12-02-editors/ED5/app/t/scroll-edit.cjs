// C: エディタを開いたままスクロールして行の要素が使い回された後に確定しても、開いた行に書くか
const { open, shot, clickCell, rowOf, checkVisible } = require('./lib.cjs')
const q = process.argv[2] || ''
const tag = q.includes('store') ? 'store' : 'signal'
;(async () => {
  const { browser, page, logs } = await open(q)
  const initial = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  const out = []
  const sc = (y) => page.evaluate((y) => { document.querySelector('.ssg-scroll-container').scrollTop = y }, y)
  const scrollAway = async () => {
    await page.mouse.move(700, 500)
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16) }
    await page.waitForTimeout(200)
    await sc(40000); await page.waitForTimeout(300)
  }
  const back = async () => { await sc(0); await page.waitForTimeout(300) }
  const diffAll = async (allowed) => {
    const now = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
    const d = []
    for (let i = 0; i < now.length; i++) if (JSON.stringify(now[i]) !== JSON.stringify(initial[i])) d.push(now[i].id)
    return d
  }
  // 1) 複数選択(参加者・検索あり)
  await clickCell(page, 'b2', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.type('たなか', { delay: 20 }); await page.waitForTimeout(300)
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space'); await page.waitForTimeout(150)
  const hl = await page.evaluate(() => { const el = document.querySelector('.ssg-select-editor-option--highlighted .ssg-select-editor-option-label'); return el && el.textContent })
  await scrollAway()
  const st1 = await page.evaluate(() => ({ editor: !!document.querySelector('.ssg-cell-editor'), popupVisible: (() => { const p = document.querySelector('.ssg-select-editor-popover'); return p ? getComputedStyle(p).visibility + '/' + getComputedStyle(p).display : 'none' })(), active: document.activeElement && document.activeElement.className }))
  await shot(page, `se-away-multi-${tag}`)
  out.push('multi after scroll away: ' + JSON.stringify(st1) + ' hl=' + hl)
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  let d = await diffAll(); out.push('multi Enter while away → changed rows: ' + JSON.stringify(d) + ' b2=' + JSON.stringify((await rowOf(page, 'b2')).attendees))
  await back()
  out.push('visible check: ' + JSON.stringify((await checkVisible(page)).bad))
  // 2) 時刻の一覧: 開いたまま遠くへスクロールして戻り、一覧の時刻を押す
  await clickCell(page, 'b3', 'start'); await page.keyboard.press('F2'); await page.waitForTimeout(300)
  await scrollAway(); await back()
  const st2 = await page.evaluate(() => ({ editor: !!document.querySelector('.ssg-cell-editor'), list: !!document.querySelector('.ssg-date-editor-popover--times'), editorRow: document.querySelector('.ssg-cell-editor') && document.querySelector('.ssg-cell-editor').getAttribute('style') }))
  out.push('time list after away+back: ' + JSON.stringify(st2))
  await shot(page, `se-back-time-${tag}`)
  if (st2.list) {
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  } else { await page.keyboard.press('Escape') }
  d = await diffAll(); out.push('time list → changed rows: ' + JSON.stringify(d) + ' b3.start=' + (await rowOf(page, 'b3')).start + ' (was ' + initial[2].start + ')')
  // 3) 日時(詳細・timeInput): 日を押した後、遠くへスクロールして、Enter
  await clickCell(page, 'b15', 'detail'); await page.keyboard.press('F2'); await page.waitForTimeout(400)
  const day = page.locator('.ssg-dp-day[aria-label="2026-12-21"]').first(); const db = await day.boundingBox(); await page.mouse.click(db.x + 5, db.y + 5); await page.waitForTimeout(200)
  await scrollAway()
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  d = await diffAll(); out.push('datetime → changed rows: ' + JSON.stringify(d) + ' b15.detail=' + (await rowOf(page, 'b15')).detail + ' (was ' + initial[14].detail + ')')
  await back()
  // 4) テキストで打ちかけ → 遠く → 戻らず Tab
  await clickCell(page, 'b4', 'title'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('ABC'); 
  await scrollAway(); await page.keyboard.press('Tab'); await page.waitForTimeout(300)
  d = await diffAll(); out.push('text → changed rows: ' + JSON.stringify(d) + ' b4.title=' + (await rowOf(page, 'b4')).title)
  // 遠くの行が書き換わっていないか(使い回された行)
  await back()
  const cv = await checkVisible(page); out.push('visible check: ' + JSON.stringify(cv.bad))
  console.log(out.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('[UNSTABLE_LIST') && !/^\[UNSTABLE|^  (in|at) /.test(l)).map((l) => l.slice(0, 300)).join('\n'))
  await browser.close()
})()
