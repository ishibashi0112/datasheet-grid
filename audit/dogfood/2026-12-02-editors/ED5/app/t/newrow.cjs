// D: 入力行に新しいエディタで入れて行にし、保存する(擪似サーバー: 遅延と失敗)
const { open, shot, rowOf } = require('./lib.cjs')
const q = process.argv[2] || ''
const tag = q.includes('store') ? 'store' : 'signal'
;(async () => {
  const { browser, page, logs } = await open(q, { width: 1700 })
  const out = []
  const newRowCell = (col) => page.locator(`.ssg-body-row[data-ssg-new-row] [data-ssg-col-key="${col}"], [data-ssg-new-row] [data-ssg-col-key="${col}"]`).first()
  await page.keyboard.press('Tab')
  // 入力行へ
  await page.evaluate(() => window.__grid.focusNewRow())
  await page.waitForTimeout(400)
  out.push('active after focusNewRow: ' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())))
  await shot(page, `nr-0-${tag}`)
  const k = (key) => page.keyboard.press(key)
  const t = (s) => page.keyboard.type(s, { delay: 15 })
  // 件名(focusNewRow は最初の編集できる列 = 件名)
  await k('F2'); await t('Weekly sync'); await k('Tab'); await page.waitForTimeout(200)
  // 日付
  await t('12/10'); await k('Tab'); await page.waitForTimeout(200)
  // 開始・終了
  await t('9'); await k('Tab'); await page.waitForTimeout(200)
  await t('1030'); await k('Tab'); await page.waitForTimeout(200)
  // 会議室: Enter で開くと入力行が行になる? → F2 で開いて ↓ で選び Tab
  await k('F2'); await page.waitForTimeout(200); await k('ArrowDown'); await k('Tab'); await page.waitForTimeout(200)
  out.push('draft after room: ' + JSON.stringify(await page.evaluate(() => { const d = document.querySelector('[data-ssg-new-row]'); return d ? d.getAttribute('data-ssg-new-row') : null })))
  // 参加者: F2 → 打って絞る → ↓ → Space → Tab
  await k('F2'); await page.waitForTimeout(300); await t('たなか'); await page.waitForTimeout(300); await k('ArrowDown'); await k('ArrowUp'); await k('Space'); await k('Tab'); await page.waitForTimeout(300)
  // 設備: F2 → Space → ↓ → Space → Tab
  await k('F2'); await page.waitForTimeout(300); await k('Space'); await k('ArrowDown'); await k('Space'); await k('Tab'); await page.waitForTimeout(300)
  // 種別: 来客 に(↓ 1 回)
  await k('F2'); await page.waitForTimeout(200); await k('ArrowDown'); await k('Tab'); await page.waitForTimeout(300)
  await shot(page, `nr-1-draft-${tag}`)
  const draftDetailEditor = await page.evaluate(() => 1)
  // 詳細: 来客 → 複数選択のはず
  await k('F2'); await page.waitForTimeout(300)
  const detailEditorKind = await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover--multi'); return p ? 'multi' : (document.activeElement && document.activeElement.className) })
  out.push('draft detail editor (kind=来客): ' + detailEditorKind)
  await k('Space'); await k('Tab'); await page.waitForTimeout(300)
  // 作成日時: 時刻だけ → 今日のその時刻
  await t('13:15'); await page.waitForTimeout(100)
  await shot(page, `nr-2-${tag}`)
  // 最後の列の Tab で行になる
  await k('Tab'); await page.waitForTimeout(400)
  const rows = await page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
  const added = rows[rows.length - 1]
  out.push('rows length: ' + rows.length + ' last: ' + JSON.stringify(added))
  const ch = await page.evaluate(() => window.__grid.getChanges())
  out.push('getChanges added: ' + JSON.stringify(ch.added) + ' addedCount=' + ch.addedCount + ' rowCount=' + ch.rowCount)
  out.push('active after last Tab: ' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())))
  await shot(page, `nr-3-added-${tag}`)
  // 保存(1 回目は失敗させる)
  await page.evaluate(() => { window.__failNext = true; window.__failEvery = 0 })
  const saveBtn = page.locator('button:has-text("保存")')
  const sb = await saveBtn.boundingBox(); await page.mouse.click(sb.x + 5, sb.y + 5)
  await page.waitForTimeout(1000)
  out.push('after failed save: msg=' + (await page.locator('.toolbar .status').allTextContents()).join(' | ') + ' changes=' + JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return [c.rowCount, c.addedCount] })))
  // 保存の待ちの間に別のセルを直す
  await page.mouse.click(sb.x + 5, sb.y + 5)
  await page.waitForTimeout(100)
  const cellB = await page.locator('.ssg-body-row[data-row-key="b4995"] [data-ssg-col-key="start"]').first().boundingBox()
  if (cellB) { await page.mouse.click(cellB.x + 10, cellB.y + 10); await t('1100'); await k('Enter') }
  await page.waitForTimeout(1200)
  const log = await page.evaluate(() => window.__serverLog)
  out.push('server log: ' + JSON.stringify(log.map((l) => ({ ok: l.ok, insert: l.payload.insert.map((r) => [r.title, r.date, r.start, r.end, r.room, r.attendees, r.equipment, r.kind, r.detail, r.createdAt]), update: l.payload.update.map((u) => [u.id, u.columnKeys]), delete: l.payload.delete }))))
  out.push('after ok save: msg=' + (await page.locator('.toolbar .status').allTextContents()).join(' | ') + ' changes=' + JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return { rows: c.rows.map((r) => [r.rowKey, r.columnKeys]), addedCount: c.addedCount } })))
  // 足した行を元に戻す(Ctrl+Z)
  await page.evaluate(() => window.__grid.focus())
  out.push('rows before undo ' + (await page.evaluate(() => window.__rows().length)))
  await k('Control+z'); await page.waitForTimeout(300)
  await k('Control+z'); await page.waitForTimeout(300)
  const ch2 = await page.evaluate(() => window.__grid.getChanges())
  out.push('after 2x undo: rows ' + (await page.evaluate(() => window.__rows().length)) + ' added=' + ch2.addedCount + ' removed=' + ch2.removedCount + ' rowsChanged=' + JSON.stringify(ch2.rows.map((r) => [r.rowKey, r.columnKeys])))
  console.log('=== ' + tag + '\n' + out.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !/UNSTABLE_LIST|^  (in|at) /.test(l)).map((l) => l.slice(0, 400)).join('\n'))
  await browser.close()
})()
