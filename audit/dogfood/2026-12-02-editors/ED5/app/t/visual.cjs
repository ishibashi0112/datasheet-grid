const { open, shot, clickCell } = require('./lib.cjs')
;(async () => {
  const scheme = process.argv[2] || 'dark'
  const { browser, page, logs } = await open('', { colorScheme: scheme, dsf: 2 })
  const clip = async (name, sel) => { const b = await page.locator(sel).first().boundingBox(); await shot(page, `v-${scheme}-${name}`, { clip: { x: Math.max(0, b.x - 260), y: Math.max(0, b.y - 60), width: 700, height: 420 } }) }
  // 1 カレンダー
  await clickCell(page, 'b3', 'date'); await page.keyboard.press('F2'); await page.waitForTimeout(400)
  await clip('calendar', '.ssg-cell-editor')
  // 月の一覧 / 年の一覧
  { const t = await page.locator('.ssg-dp-nav-title').boundingBox(); await page.mouse.click(t.x + 5, t.y + 5); await page.waitForTimeout(200); await clip('calendar-months', '.ssg-cell-editor'); await page.mouse.click(t.x + 5, t.y + 5); await page.waitForTimeout(200); await clip('calendar-years', '.ssg-cell-editor') }
  await page.keyboard.press('Escape'); await page.waitForTimeout(150)
  // 2 時刻の一覧
  await clickCell(page, 'b3', 'start'); await page.keyboard.press('F2'); await page.waitForTimeout(300)
  await clip('timelist', '.ssg-cell-editor')
  // 読めない文字
  await page.keyboard.press('Control+a'); await page.keyboard.type('99:99'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await clip('timelist-unreadable', '.ssg-cell-editor')
  await page.keyboard.press('Escape')
  // 一覧の無い time(詳細の 片付け 行)で読めない文字 → 吹き出し
  await clickCell(page, 'b4', 'detail'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('xx'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await clip('time-nolist-unreadable', '.ssg-cell-editor')
  await page.keyboard.press('Escape')
  // 3 日時 + timeInput
  await clickCell(page, 'b1', 'detail'); await page.keyboard.press('F2'); await page.waitForTimeout(400)
  await clip('datetime-timeinput', '.ssg-cell-editor')
  await page.keyboard.press('Control+a'); await page.keyboard.type('あいう'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await clip('datetime-unreadable', '.ssg-cell-editor')
  await page.keyboard.press('Escape')
  // 4 複数選択(参加者 3 人 = あふれる)
  await clickCell(page, 'b3', 'attendees'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await clip('multi-editor-overflow', '.ssg-cell-editor')
  await page.keyboard.type('やまだ'); await page.waitForTimeout(300)
  await clip('multi-editor-typing', '.ssg-cell-editor')
  const inputBox = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const p = a.closest('.ssg-cell-editor').getBoundingClientRect(); return { input: [r.left, r.right, r.width], editor: [p.left, p.right], value: a.value, scrollLeft: a.parentElement.scrollLeft } })
  console.log('search input vs editor box:', JSON.stringify(inputBox))
  await page.keyboard.press('Escape')
  // 設備(検索なし)
  await clickCell(page, 'b3', 'equipment'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await clip('multi-equipment', '.ssg-cell-editor')
  await page.keyboard.press('Escape')
  // 5 ツールチップ(チップが切れたセル)
  const c = await page.locator('.ssg-body-row[data-row-key="b3"] [data-ssg-col-key="attendees"]').first().boundingBox()
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.waitForTimeout(900)
  await clip('chips-tooltip', '.ssg-body-row[data-row-key="b3"] [data-ssg-col-key="attendees"]')
  console.log('tooltip text:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip--visible')].map((e) => e.textContent))))
  // 6 全体(固定列・チップ・チェックボックス)
  await page.mouse.move(5, 5)
  await page.mouse.move(700, 400); await page.mouse.wheel(300, 200); await page.waitForTimeout(400)
  await shot(page, `v-${scheme}-overview`)
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
