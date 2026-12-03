// 発注明細: 置換の組み合わせ(node p2-purchase.mjs [base] [only])
import { open, helpers } from './lib.mjs'
import fs from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5666/'
const only = process.argv[3]
const out = process.env.OUT ?? '../out/p2'
fs.mkdirSync(out, { recursive: true })
const results = []

async function test(name, fn) {
  if (only && !name.includes(only)) return
  const ctx = await open(base + '#purchase')
  const { page, browser, consoleMsgs } = ctx
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="L0001"]')
  await h.wait(400)
  const rows0 = await page.evaluate(() => window.__rowsPurchase)
  let res
  try {
    res = await fn({ page, h, rows0 })
  } catch (error) {
    res = { error: String(error).slice(0, 500) }
  }
  const logs = await h.takeLog()
  results.push({ name, ...res, console: consoleMsgs })
  console.log('\n##', name)
  console.log(JSON.stringify(res, null, 1).slice(0, 3000))
  const rc = logs.log.filter((l) => l.event === 'onRowsChange').length
  console.log('onRowsChange calls:', rc, 'console:', JSON.stringify(consoleMsgs).slice(0, 800))
  await browser.close()
}

const rowsNow = (page) => page.evaluate(() => window.__rowsPurchase)
const changes = (page) =>
  page.evaluate(() => {
    const c = window.__purchase.getChanges()
    return { rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys })), cellCount: c.cellCount, added: c.added?.length, removed: c.removed?.length }
  })
function diffRows(a, b) {
  const out = []
  const bm = new Map(b.map((r) => [r.id, r]))
  for (const r of a) {
    const s = bm.get(r.id)
    if (!s) { out.push({ id: r.id, removed: true }); continue }
    for (const k of Object.keys(r)) if (JSON.stringify(r[k]) !== JSON.stringify(s[k])) out.push({ id: r.id, k, from: r[k], to: s[k] })
  }
  for (const r of b) if (!a.find((x) => x.id === r.id)) out.push({ id: r.id, added: r })
  return out
}

async function openReplace(page, h, query, replacement) {
  await h.clickCell('L0002', 'kind')
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type(query)
  await h.wait(500)
  const box = await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await h.wait(100)
  const focus1 = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  if (replacement !== undefined) await page.keyboard.type(replacement)
  await h.wait(100)
  return focus1
}
async function clickButton(page, name) {
  const b = await page.locator('.ssg-find-bar button', { hasText: name }).filter({ hasText: new RegExp(`^${name}$`) }).first().boundingBox()
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
}

await test('A 社名を一括で直す(ボタン + replaceAll)', async ({ page, h, rows0 }) => {
  const hits = rows0.filter((r) => r.supplier.includes('(株)'))
  const editable = hits.filter((r) => r.status !== '発注済')
  await page.getByRole('button', { name: '社名を一括で直す' }).click()
  await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('件を置換'), null, { timeout: 15000 })
  const msg = await page.getByTestId('message').textContent()
  const bar = await h.findBar()
  const rows1 = await rowsNow(page)
  const d = diffRows(rows0, rows1)
  const wrong = d.filter((x) => x.k !== 'supplier' || !String(x.to).includes('株式会社') || String(x.to).includes('(株)'))
  const fromLocked = d.filter((x) => rows0.find((r) => r.id === x.id).status === '発注済')
  await page.screenshot({ path: `${out}/A-after.png` })
  const ch = await changes(page)
  await page.keyboard.press('Escape')
  await h.clickCell('L0002', 'kind')
  await page.keyboard.press('Control+z')
  await h.wait(400)
  const rows2 = await rowsNow(page)
  const ch2 = await changes(page)
  return {
    expectReplaced: editable.length,
    expectSkipped: hits.length - editable.length,
    msg,
    barMessage: bar?.status,
    changedCells: d.length,
    wrong: wrong.slice(0, 3),
    fromLocked: fromLocked.length,
    changes: { rows: ch.rows.length, cellCount: ch.cellCount, cols: [...new Set(ch.rows.flatMap((r) => r.cols))] },
    afterUndoDiff: diffRows(rows0, rows2).length,
    afterUndoChanges: ch2.cellCount,
  }
})

await test('B 備考を 1 件ずつ置換してからすべて置換(Ctrl+H)', async ({ page, h, rows0 }) => {
  const focus1 = await openReplace(page, h, '大阪支店', '大阪営業所')
  const bar0 = await h.findBar()
  // 置換後の欄で Enter = 置換して次へ
  await page.keyboard.press('Enter')
  await h.wait(400)
  const bar1 = await h.findBar()
  const rows1 = await rowsNow(page)
  const d1 = diffRows(rows0, rows1)
  await clickButton(page, '置換')
  await h.wait(400)
  const bar2 = await h.findBar()
  const d2 = diffRows(rows0, await rowsNow(page))
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar3 = await h.findBar()
  const rows3 = await rowsNow(page)
  const d3 = diffRows(rows0, rows3)
  await page.screenshot({ path: `${out}/B-after-all.png` })
  const hits = rows0.filter((r) => r.note.includes('大阪支店'))
  const lockedHits = hits.filter((r) => r.status === '発注済')
  return {
    focusAfterTab: focus1,
    bar0: { count: bar0.count, status: bar0.status },
    first: { bar: { count: bar1.count, status: bar1.status, current: bar1.current }, changed: d1 },
    second: { bar: { count: bar2.count, status: bar2.status, current: bar2.current }, changed: d2.length },
    all: { bar: { count: bar3.count, status: bar3.status, marks: bar3.marks }, changed: d3.length, wrongCols: d3.filter((x) => x.k !== 'note').length, expectedEditable: hits.length - lockedHits.length, lockedHits: lockedHits.length },
    changes: (await changes(page)).cellCount,
  }
})

await test('C 状態(select): 候補の名前へ / 候補に無い名前へ', async ({ page, h, rows0 }) => {
  await openReplace(page, h, '申請中', '承認済')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar1 = await h.findBar()
  const rows1 = await rowsNow(page)
  const d1 = diffRows(rows0, rows1)
  // 候補に無い名前
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').fill('')
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('下書き')
  await h.wait(500)
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('保留')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar2 = await h.findBar()
  const d2 = diffRows(rows1, await rowsNow(page))
  await page.screenshot({ path: `${out}/C-after.png` })
  return {
    expect: rows0.filter((r) => r.status === '申請中').length,
    approve: { msg: bar1.status, changed: d1.length, sample: d1.slice(0, 2) },
    notOption: { msg: bar2.status, changed: d2.length, count: bar2.count },
  }
})

await test('D 区分(editorForRow: 物品 = select / 役務 = text、valueFormatter あり)', async ({ page, h, rows0 }) => {
  await openReplace(page, h, '文具', '什器')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar1 = await h.findBar()
  const rows1 = await rowsNow(page)
  const d1 = diffRows(rows0, rows1)
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('スポット')
  await h.wait(500)
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('単発')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar2 = await h.findBar()
  const d2 = diffRows(rows1, await rowsNow(page))
  return {
    goods: { expectHits: rows0.filter((r) => r.kind === '物品' && r.category === 'stationery').length, msg: bar1.status, changed: d1.length, sample: d1.slice(0, 2) },
    service: { expectHits: rows0.filter((r) => r.category === 'スポット').length, msg: bar2.status, changed: d2.length, sample: d2.slice(0, 2) },
  }
})

await test('E 部署(valueFormatter でコード→名前)/ タグ(複数選択)/ 金額(計算)/ 数量(number)', async ({ page, h, rows0 }) => {
  const r = {}
  await openReplace(page, h, '総務部', '人事部')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  r.dept = { bar: (await h.findBar()).status, count: (await h.findBar()).count, changed: diffRows(rows0, await rowsNow(page)).length }
  for (const [q, label] of [['至急', 'tags'], ['25,600', 'amount'], ['46', 'qty']]) {
    await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click()
    await page.keyboard.press('Control+a')
    await page.keyboard.type(q)
    await h.wait(600)
    await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
    await page.keyboard.press('Control+a')
    await page.keyboard.type('X')
    await clickButton(page, 'すべて置換')
    await h.wait(1200)
    const bar = await h.findBar()
    r[label] = { bar: bar.status, count: bar.count, changed: diffRows(rows0, await rowsNow(page)).length }
  }
  // 置換ボタン 1 件(飛ばすセルが今の当たり)
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('総務部')
  await h.wait(600)
  await clickButton(page, '置換')
  await h.wait(400)
  const b = await h.findBar()
  r.deptOne = { bar: b.status, count: b.count, current: b.current, currentCol: b.currentCol }
  await page.screenshot({ path: `${out}/E-skip.png` })
  return r
})

await test('F 品名(validate reject)と発注済(canEditCell)', async ({ page, h, rows0 }) => {
  await openReplace(page, h, 'トナー', 'トナー(純正品・大容量タイプ・黒色・2本組)')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar1 = await h.findBar()
  const d1 = diffRows(rows0, await rowsNow(page))
  // 空にする置換(必須で拒否)
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Delete')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar2 = await h.findBar()
  const d2 = diffRows(rows0, await rowsNow(page))
  // 短い置換は通る
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
  await page.keyboard.type('トナー黒')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar3 = await h.findBar()
  const d3 = diffRows(rows0, await rowsNow(page))
  const hits = rows0.filter((r) => r.item.includes('トナー'))
  return {
    hits: hits.length,
    locked: hits.filter((r) => r.status === '発注済').length,
    long: { msg: bar1.status, changed: d1.length },
    empty: { msg: bar2.status, changed: d2.length },
    ok: { msg: bar3.status, changed: d3.length, count: bar3.count },
    invalid: await page.evaluate(() => window.__purchase.getInvalidCells().length),
  }
})

await test('G 固定行・合計行・入力行の下書きは対象外', async ({ page, h, rows0 }) => {
  // 入力行に「東京」を含む下書き
  await page.getByRole('button', { name: '行を追加' }).click()
  await h.wait(300)
  await page.keyboard.press('F2')
  await page.keyboard.type('東京商会')
  await page.keyboard.press('Tab')
  await h.wait(200)
  const draftBefore = await page.evaluate(() => document.querySelector('[data-pane="center"][data-ssg-new-row]')?.getAttribute('data-ssg-new-row'))
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type('東京')
  await h.wait(600)
  const bar0 = await h.findBar()
  const pinnedMarks = await page.evaluate(() => document.querySelectorAll('.ssg-pinned-row .ssg-find-mark, [data-ssg-new-row] .ssg-find-mark, .ssg-total-row .ssg-find-mark').length)
  {
    const box = await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await page.keyboard.type('東京都')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar1 = await h.findBar()
  const rows1 = await rowsNow(page)
  const d = diffRows(rows0, rows1)
  const pinnedText = await page.evaluate(() => document.querySelector('.ssg-pinned-row')?.textContent)
  const newRow = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"][data-ssg-new-row], [data-pane="center"].ssg-body-row--added')].map((r) => ({ state: r.getAttribute('data-ssg-new-row'), cls: r.className, text: r.textContent })))
  await page.screenshot({ path: `${out}/G-after.png` })
  const hits = rows0.filter((r) => Object.values(r).some((v) => String(v).includes('東京')))
  return { draftBefore, bar0: { count: bar0.count }, pinnedMarks, bar1: bar1.status, changed: d.length, addedRows: d.filter((x) => x.added).map((x) => x.added), hitRows: hits.length, pinnedText, newRow }
})

await test('H 選んだ範囲だけ', async ({ page, h, rows0 }) => {
  await h.clickCell('L0002', 'note')
  await h.clickCell('L0006', 'note', { shift: true })
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type('大阪支店')
  await h.wait(500)
  const before = await h.findBar()
  const cb = page.locator('.ssg-find-bar input[type="checkbox"]')
  const box = await cb.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await h.wait(400)
  const scoped = await h.findBar()
  const overlay = await page.evaluate(() => {
    const o = document.querySelector('.ssg-find-scope-overlay')
    if (!o) return null
    const r = o.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, bg: getComputedStyle(o).backgroundColor }
  })
  await page.screenshot({ path: `${out}/H-scope.png` })
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click()
  await page.keyboard.type('大阪営業所')
  await clickButton(page, 'すべて置換')
  await h.wait(1200)
  const after = await h.findBar()
  const d = diffRows(rows0, await rowsNow(page))
  await page.screenshot({ path: `${out}/H-after.png` })
  return {
    before: before.count,
    scoped: { count: scoped.count, checked: scoped.inputs[2], status: scoped.status },
    overlay,
    after: { count: after.count, status: after.status },
    changed: d.map((x) => x.id + ':' + x.k),
  }
})

await test('I 置換 → 保存(失敗 → 成功)→ 元に戻す', async ({ page, h, rows0 }) => {
  await openReplace(page, h, '大阪支店', '大阪営業所')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  await page.keyboard.press('Escape')
  await h.wait(200)
  const ch = await changes(page)
  await page.evaluate(() => (window.__failNextSave = true))
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('[data-testid="message"]')?.textContent?.includes('保存中'), null, { timeout: 8000 })
  const msgFail = await page.getByTestId('message').textContent()
  const chFail = await changes(page)
  const unsavedMarks = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--unsaved').length)
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('[data-testid="message"]')?.textContent?.includes('保存中'), null, { timeout: 8000 })
  const msgOk = await page.getByTestId('message').textContent()
  const chOk = await changes(page)
  const server = (await page.evaluate(() => window.__serverLog)) ?? []
  const lastPayload = server.at(-1)?.payload.payload ?? { updated: [] }
  const payloadOk = lastPayload.updated.every((u) => u.columnKeys.length === 1 && u.columnKeys[0] === 'note' && u.row.note.includes('大阪営業所'))
  // 保存の後に元に戻す → また未保存になる
  await h.clickCell('L0002', 'kind')
  await page.keyboard.press('Control+z')
  await h.wait(400)
  const chUndo = await changes(page)
  const d = diffRows(rows0, await rowsNow(page))
  return { before: ch.cellCount, msgFail, afterFail: chFail.cellCount, unsavedMarks, msgOk, afterOk: chOk.cellCount, payloadRows: lastPayload.updated.length, payloadOk, afterUndo: chUndo.cellCount, diffAfterUndo: d.length }
})

await test('J 置換の段を開いたまま並べ替え・絞り込み・セルの編集', async ({ page, h, rows0 }) => {
  await openReplace(page, h, '大阪支店', '大阪営業所')
  const bar0 = await h.findBar()
  // ほかのセルを直す
  await h.clickCell('L0003', 'note')
  await page.keyboard.press('F2')
  await page.keyboard.type('大阪支店へ直送')
  await page.keyboard.press('Enter')
  await h.wait(600)
  const bar1 = await h.findBar()
  // 並べ替え(見出しのクリック)
  const head = await page.locator('.ssg-header-cell[data-ssg-col-key="note"], [role="columnheader"]:has-text("備考")').first().boundingBox()
  await page.mouse.click(head.x + 20, head.y + head.height / 2)
  await h.wait(600)
  const bar2 = await h.findBar()
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar3 = await h.findBar()
  const d = diffRows(rows0, await rowsNow(page))
  return { bar0: bar0.count, afterEdit: bar1.count, afterSortClick: { count: bar2?.count, open: !!bar2 }, afterAll: bar3?.status, changed: d.length, sortState: await page.evaluate(() => JSON.stringify(window.__purchase.getState().sort)) }
})

fs.writeFileSync(`${out}/purchase-results.json`, JSON.stringify(results, null, 1))
