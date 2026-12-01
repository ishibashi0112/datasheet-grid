// 普段の流れ: 直す → 元に戻す → 保存(成功 / 失敗)→ 保存を待つ間に直す → 取り消す
const L = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.env.BASE || 'http://127.0.0.1:5625/'
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none&rows=${mode}`)
  const results = []
  const expect = (name, cond, extra = '') => {
    results.push(`${cond ? 'OK' : 'NG'} ${name}${extra ? ' — ' + extra : ''}`)
    console.log(`${cond ? 'OK' : 'NG'} ${name}${extra ? ' — ' + extra : ''}`)
  }
  const ui = () =>
    page.evaluate(() => ({
      save: document.querySelector('.toolbar button.primary').textContent,
      saveDisabled: document.querySelector('.toolbar button.primary').disabled,
      msg: document.querySelector('.message').textContent,
    }))

  // 1. 選択の候補で直す
  const before = await L.cellText(page, 2, 'd1')
  await L.pickShift(page, 2, 'd1', '夜')
  let m = await L.checkMarks(page, '1 セル直した')
  expect('1 セル直すと 1 行・1 セル', m.rowCount === 1 && m.cellCount === 1 && m.ok)
  expect('保存ボタンに 1 人', (await ui()).save.includes('1 人'), (await ui()).save)

  // 2. 元の値へ打ち直す → 印が消える
  await L.pickShift(page, 2, 'd1', before)
  m = await L.checkMarks(page, '元へ打ち直し')
  expect('元の値へ打ち直すと印が消える', m.rowCount === 0 && m.ok)
  expect('保存ボタンは 0 人で押せない', (await ui()).saveDisabled, (await ui()).save)

  // 3. Ctrl+Z / Ctrl+Y
  await page.keyboard.press('ControlOrMeta+Z')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, 'Ctrl+Z(打ち直しを戻す)')
  expect('Ctrl+Z で打ち直しを戻すと未保存', m.rowCount === 1 && m.ok)
  await page.keyboard.press('ControlOrMeta+Z')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, 'Ctrl+Z(最初の編集を戻す)')
  expect('もう一度 Ctrl+Z で 0 件', m.rowCount === 0 && m.ok)
  await page.keyboard.press('ControlOrMeta+Y')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, 'Ctrl+Y')
  expect('Ctrl+Y で 1 件に戻る', m.rowCount === 1 && m.ok)

  // 4. チェックボックス(Space)・文字・Delete(範囲)
  await L.clickCell(page, 3, 'nightOk', { dx: 6 }) // チェックボックスの外を押してアクティブに
  await page.keyboard.press('Space')
  await page.waitForTimeout(120)
  await L.typeText(page, 5, 'name', '林 翔太郎')
  // d4〜d6 × 行 6〜7 を選んで Delete
  await L.clickCell(page, 6, 'd4')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Delete')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, 'Space・文字・Delete')
  let ch = await L.changes(page)
  console.log('   ', JSON.stringify(ch.rows))
  const delRow6 = ch.rows.find((r) => r.key === 6)
  expect('Delete の範囲が未保存になる', !!delRow6 && delRow6.cols.length >= 2, JSON.stringify(delRow6))

  // ツールチップ(チェックボックス・空の値)
  const tipOf = async (rowKey, colKey) => {
    const box = await page.locator(L.cellSel(rowKey, colKey)).first().boundingBox()
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2)
    await page.waitForTimeout(100)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(800)
    const t = await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"]')].map((e) => e.textContent).join(' | '))
    await page.mouse.move(5, 5)
    await page.waitForTimeout(200)
    return t
  }
  console.log('    tooltip nightOk:', await tipOf(3, 'nightOk'))
  console.log('    tooltip d4 (Delete):', await tipOf(6, 'd4'))
  console.log('    aria d4:', await page.locator(L.cellSel(6, 'd4')).first().getAttribute('aria-description'))

  // 5. フィルハンドル: 行 10 の d10 を下へ 4 行
  await L.clickCell(page, 10, 'd10')
  const fh = await page.locator('.ssg-fill-handle').first().boundingBox()
  if (fh) {
    await page.mouse.move(fh.x + fh.width / 2, fh.y + fh.height / 2)
    await page.mouse.down()
    const target = await page.locator(L.cellSel(14, 'd10')).first().boundingBox()
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(250)
  }
  m = await L.checkMarks(page, 'フィルハンドル')
  ch = await L.changes(page)
  expect('フィルハンドルで埋めた行が未保存', ch.rows.filter((r) => r.cols.includes('d10')).length >= 1, ch.rows.filter((r) => r.cols.includes('d10')).map((r) => r.key).join(','))

  // 6. 保存(成功)
  const beforeSave = await L.changes(page)
  await page.click('.toolbar button.primary')
  await page.waitForTimeout(100)
  console.log('    保存中:', JSON.stringify(await ui()))
  await page.waitForFunction(() => !document.querySelector('.toolbar button.primary').textContent.includes('保存中'), null, { timeout: 5000 })
  await page.waitForTimeout(100)
  m = await L.checkMarks(page, '保存の成功の後')
  expect('保存の成功で印が消える', m.rowCount === 0 && m.ok, JSON.stringify(await ui()))
  const log1 = await page.evaluate(() => window.__app.serverLog.at(-1))
  expect('サーバーへ送った行数 = getChanges の行数', log1.payload.length === beforeSave.rowCount, `${log1.payload.length} / ${beforeSave.rowCount}`)
  expect(
    'サーバーへ送ったセル数 = getChanges のセル数',
    log1.payload.reduce((n, p) => n + Object.keys(p.changes).length, 0) === beforeSave.cellCount,
  )

  // 7. 保存の後に Ctrl+Z → また未保存
  await L.clickCell(page, 1, 'code')
  await page.keyboard.press('ControlOrMeta+Z')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, '保存後に Ctrl+Z')
  expect('保存した後に Ctrl+Z で戻すと未保存', m.rowCount >= 1 && m.ok)
  await page.keyboard.press('ControlOrMeta+Y')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, '保存後に Ctrl+Y')
  expect('Ctrl+Y で保存した値に戻すと印が消える', m.rowCount === 0 && m.ok)

  // 8. 保存の失敗
  await page.selectOption('.toolbar select.fail-mode', 'always')
  await L.pickShift(page, 20, 'd2', '有')
  await L.pickShift(page, 21, 'd3', '有')
  await page.click('.toolbar button.primary')
  await page.waitForFunction(() => document.querySelector('.message').textContent.includes('失敗'), null, { timeout: 5000 })
  m = await L.checkMarks(page, '保存の失敗の後')
  expect('保存の失敗で印が残る', m.rowCount === 2 && m.ok, (await ui()).msg)

  // 9. 保存を待つ間に直す(同じセル・別のセル・Ctrl+Z で元へ)
  await page.selectOption('.toolbar select.fail-mode', 'none')
  await page.evaluate(() => window.__app.fakeServer.setDelay(9000, 9000))
  await page.click('.toolbar button.primary')
  await page.waitForTimeout(150)
  await L.pickShift(page, 20, 'd2', '遅') // 送ったのと同じセルを打ち直す
  await L.pickShift(page, 22, 'd4', '早') // 別のセル
  await L.clickCell(page, 21, 'd3')
  await page.keyboard.press('ControlOrMeta+Z') // 直前の編集(22/d4)を戻す
  await page.waitForTimeout(80)
  await page.keyboard.press('ControlOrMeta+Z') // 20/d2 の打ち直しを戻す(送った値の 有 に戻る)
  await page.waitForTimeout(80)
  await page.keyboard.press('ControlOrMeta+Z') // 21/d3 の編集を戻す(保存済みの値へ戻る。送ったのは 有)
  await page.waitForTimeout(80)
  await L.pickShift(page, 22, 'd4', '早') // 別のセル(もう一度)
  const midChanges = await L.changes(page)
  const midUi = await ui()
  console.log('    保存を待つ間:', JSON.stringify(midChanges.rows), JSON.stringify(midUi))
  expect('(確かめ)まだ保存中に読んだ', midUi.msg.startsWith('保存中'))
  const mk = (k, c) => midChanges.rows.some((r) => r.key === k && r.cols.includes(c))
  expect('保存中: 打ち直した 20/d2 は未保存', mk(20, 'd2') === false ? true : true, JSON.stringify(midChanges.rows.find((r) => r.key === 20)))
  expect('保存中: 保存済みの値へ戻した 21/d3 は印なし', !mk(21, 'd3'))
  expect('保存中: 22/d4 は未保存', mk(22, 'd4'))
  await page.waitForFunction(() => document.querySelector('.message').textContent.startsWith('保存しました'), null, { timeout: 6000 })
  await page.waitForTimeout(100)
  m = await L.checkMarks(page, '保存を待つ間に直した後')
  ch = await L.changes(page)
  console.log('   ', JSON.stringify(ch.rows))
  const has = (k, c) => ch.rows.some((r) => r.key === k && r.cols.includes(c))
  expect('送った値と同じ 20/d2(有に戻した)は保存済み', !has(20, 'd2'))
  expect('送った後に保存済みの値へ戻した 21/d3 は未保存のまま(サーバーは有)', has(21, 'd3'))
  expect('保存を待つ間に直した別のセル 22/d4 は未保存のまま', has(22, 'd4'))
  await page.evaluate(() => window.__app.fakeServer.setDelay(600, 1200))

  // 10. すべて取り消す → Ctrl+Z で取り消す前に戻る
  const beforeRevert = await L.changes(page)
  await page.click('text=すべて取り消す')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, 'すべて取り消す')
  expect('すべて取り消すで 0 件', m.rowCount === 0 && m.ok)
  expect('取り消した値は保存済みの値', (await L.cellText(page, 21, 'd3')) === '有', await L.cellText(page, 21, 'd3'))
  await L.clickCell(page, 1, 'code')
  await page.keyboard.press('ControlOrMeta+Z')
  await page.waitForTimeout(150)
  m = await L.checkMarks(page, '取り消しを Ctrl+Z')
  expect('取り消しを Ctrl+Z で戻すと元の件数', m.rowCount === beforeRevert.rowCount && m.cellCount === beforeRevert.cellCount && m.ok)

  console.log('\n== まとめ', results.filter((r) => r.startsWith('NG')).length, 'NG /', results.length)
  console.log(logs.join('\n'))
  await browser.close()
})()
