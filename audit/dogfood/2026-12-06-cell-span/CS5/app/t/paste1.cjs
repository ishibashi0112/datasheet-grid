const { open } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const snap = (ids, keys) => page.evaluate(([ids, keys]) => { const m = new Map(window.__app.rows().map((r) => [r.id, r])); return ids.map((id) => `${id}:${keys.map((k) => m.get(id)[k]).join('/')}`).join(' ') }, [ids, keys])
  const lastLog = () => page.evaluate(() => { const l = window.__rowsChangeLog; return `#${l.length} ` + (l.length ? `${l[l.length - 1].changedIds.length}[${l[l.length - 1].changedIds.slice(0, 10).join(',')}]` : '-') })
  const skipped = () => page.evaluate(() => { const s = window.__pasteSkipped || []; window.__pasteSkipped = []; return JSON.stringify(s) })
  const clip = () => page.evaluate(() => navigator.clipboard.readText())
  const setClip = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t)
  const go = async (k) => { await page.evaluate((k) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(k), { align: 'start' }) }, k); await page.waitForTimeout(300) }
  const out = (...a) => console.log(...a)
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(300) }

  // a) 1 セル(S5 遅番)をコピーして 中番の結合(S3-S4)へ
  await page.mouse.click(colX.slot, await rowY('S5')); await page.keyboard.press('Control+c'); await page.waitForTimeout(150)
  out('a) clip:', JSON.stringify(await clip()))
  await page.mouse.click(colX.slot, await rowY('S4')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('   ->', await snap(['S2', 'S3', 'S4', 'S5'], ['slot']), await lastLog(), 'skipped', await skipped())
  await undo()
  // b) 2 行の TSV(行ごとに違う)を結合の上に
  await setClip('早番\n遅番')
  await page.mouse.click(colX.slot, await rowY('S3')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('b) 早番/遅番 ->', await snap(['S2', 'S3', 'S4', 'S5'], ['slot']), await lastLog(), 'skipped', await skipped())
  await undo()
  // c) 同じ値の 2 行
  await setClip('早番\n早番')
  await page.mouse.click(colX.slot, await rowY('S3')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('c) 早番/早番 ->', await snap(['S2', 'S3', 'S4', 'S5'], ['slot']), await lastLog(), 'skipped', await skipped())
  await undo()
  // d) 結合をコピー(中番 S3-S4 を選んで Ctrl+C)して 担当の列(結合なし)へ
  await page.mouse.click(colX.slot, await rowY('S3')); await page.keyboard.press('Control+c'); await page.waitForTimeout(150)
  out('d) copy merge clip:', JSON.stringify(await clip()))
  // e) 範囲(日付〜区分、S1〜S5)をコピー
  await page.mouse.click(colX.date, await rowY('S1')); await page.keyboard.down('Shift'); await page.mouse.click(colX.kind, await rowY('S4')); await page.keyboard.up('Shift')
  await page.keyboard.press('Control+c'); await page.waitForTimeout(150)
  out('e) range copy:', JSON.stringify(await clip()))
  out('   sel:', await page.evaluate(() => JSON.stringify(window.__app.grid().getSelection())))
  // f) 休業日の行(S39)の 担当〜区分(slot の colSpan の隠れた所)へ 3 列の TSV を貼る
  await go('S30')
  await setClip('山田 太郎\t通常')
  await page.mouse.click(colX.staff, await rowY('S39')); await page.waitForTimeout(100)
  out('f) active at S39 staff click:', await page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return g.getRowKey(a.row) + ':' + a.col }))
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('   ->', await snap(['S39'], ['slot', 'staff', 'kind', 'note']), await lastLog(), 'skipped', await skipped())
  // g) 休業日の 備考(colSpan 3)へ 2 列の TSV(右は 確認 = 隠れた所)
  await setClip('臨時休業\tTRUE')
  await page.mouse.click(colX.note, await rowY('S39')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('g) note+confirmed ->', await snap(['S39'], ['note', 'confirmed']), await lastLog(), 'skipped', await skipped())
  await undo()
  // h) 切り取り: 中番の結合(S3-S4)を Ctrl+X → 遅番(S8)へ Ctrl+V
  await go('S1')
  await page.mouse.click(colX.slot, await rowY('S3')); await page.keyboard.press('Control+x'); await page.waitForTimeout(150)
  out('h) cut clip:', JSON.stringify(await clip()))
  await page.mouse.click(colX.slot, await rowY('S8')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('   ->', await snap(['S3', 'S4', 'S5', 'S8', 'S9', 'S10', 'S11'], ['slot']), await lastLog(), 'skipped', await skipped())
  await undo()
  out('   undo ->', await snap(['S3', 'S4', 'S5', 'S8', 'S9', 'S10', 'S11'], ['slot']), await lastLog())
  // i) 切り取り: 日付の結合 12/2(S6-S8) → 12/1 の結合(S1-S5)へ
  await page.mouse.click(colX.date, await rowY('S7')); await page.keyboard.press('Control+x'); await page.waitForTimeout(150)
  out('i) cut clip:', JSON.stringify(await clip()))
  await page.mouse.click(colX.date, await rowY('S2')); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  out('   ->', await snap(['S1', 'S3', 'S5', 'S6', 'S7', 'S8', 'S9'], ['date']), await lastLog(), 'skipped', await skipped())
  await undo()
  out('   undo ->', await snap(['S1', 'S3', 'S5', 'S6', 'S7', 'S8', 'S9'], ['date']))
  out(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n'))
  await browser.close()
})()
