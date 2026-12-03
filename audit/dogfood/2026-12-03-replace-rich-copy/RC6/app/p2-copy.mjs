// 発注明細: 書式つきのコピーと見出しの行
import { open, helpers } from './lib.mjs'
import fs from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5666/'
const only = process.argv[3]
const out = process.env.OUT ?? '../out/p2'
const results = {}

async function test(name, query, fn) {
  if (only && !name.includes(only)) return
  const { page, browser, context, consoleMsgs } = await open(base + query + '#purchase')
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="L0001"]')
  await h.wait(500)
  let res
  try {
    res = await fn({ page, h, context })
  } catch (error) {
    res = { error: String(error).slice(0, 600) }
  }
  const logs = await h.takeLog()
  res.clipCalls = logs.clip.map((c) => (c.method === 'write' ? { method: 'write', types: c.items.map((i) => Object.keys(i)) } : { method: c.method, len: c.text?.length }))
  res.onRowsChange = logs.log.filter((l) => l.event === 'onRowsChange').length
  res.console = consoleMsgs
  results[name] = res
  console.log('\n##', name)
  console.log(JSON.stringify(res, null, 1).slice(0, 5000))
  await browser.close()
}

async function pasteHtmlPage(context, html, file) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1400, height: 400 })
  await page.setContent('<html><body style="font-family: sans-serif; background: #fff; padding: 12px"><div id="ed" contenteditable="true" style="min-height: 200px; outline: 1px dashed #999; padding: 8px"></div></body></html>')
  await page.click('#ed')
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(300)
  const pasted = await page.evaluate(() => document.querySelector('#ed').innerHTML.length)
  await page.screenshot({ path: file })
  await page.close()
  return pasted
}

function summarizeHtml(html) {
  if (!html) return null
  const rows = html.split('<tr').length - 1
  const ths = html.split('<th').length - 1
  const colspans = [...html.matchAll(/colspan="?(\d+)/g)].map((m) => m[1])
  const rowspans = [...html.matchAll(/rowspan="?(\d+)/g)].map((m) => m[1])
  const bgs = [...new Set([...html.matchAll(/background(?:-color)?:\s*([^;"]+)/g)].map((m) => m[1]))]
  const colors = [...new Set([...html.matchAll(/[^-]color:\s*([^;"]+)/g)].map((m) => m[1]))]
  const mso = [...new Set([...html.matchAll(/mso-number-format:([^;"]+(?:;[^;"]*)?)/g)].map((m) => m[1]))]
  const aligns = [...new Set([...html.matchAll(/text-align:\s*([^;"]+)/g)].map((m) => m[1]))]
  return { len: html.length, rows, ths, colspans, rowspans, bgs, colors, mso, aligns }
}

await test('R1 金額のグループ・チップ・カラースケールを含む範囲', '', async ({ page, h, context }) => {
  await h.clickCell('L0001', 'supplier')
  await h.clickCell('L0004', 'note', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(400)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/R1.html`, clip['text/html'] ?? '')
  fs.writeFileSync(`${out}/R1.txt`, clip['text/plain'] ?? '')
  const pasted = await pasteHtmlPage(context, clip['text/html'], `${out}/R1-pasted.png`)
  return { text: clip['text/plain'], html: summarizeHtml(clip['text/html']), pasted }
})

await test('R2 グループの中だけ(数量〜金額)', '', async ({ page, h, context }) => {
  await h.clickCell('L0002', 'qty')
  await h.clickCell('L0003', 'amount', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(400)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/R2.html`, clip['text/html'] ?? '')
  await pasteHtmlPage(context, clip['text/html'], `${out}/R2-pasted.png`)
  return { text: clip['text/plain'], html: summarizeHtml(clip['text/html']), raw: clip['text/html'].slice(0, 1500) }
})

await test('R3 グループに半分かかる(単価〜状態)', '', async ({ page, h }) => {
  await h.clickCell('L0002', 'price')
  await h.clickCell('L0003', 'status', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(400)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/R3.html`, clip['text/html'] ?? '')
  return { text: clip['text/plain'], html: summarizeHtml(clip['text/html']) }
})

await test('R4 ダーク(theme=dark)でコピーした色', '?theme=dark', async ({ page, h, context }) => {
  await h.clickCell('L0001', 'price')
  await h.clickCell('L0004', 'status', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(400)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/R4-dark.html`, clip['text/html'] ?? '')
  await page.screenshot({ path: `${out}/R4-dark-grid.png` })
  await pasteHtmlPage(context, clip['text/html'], `${out}/R4-dark-pasted.png`)
  return { html: summarizeHtml(clip['text/html']) }
})

await test('R4b ライトで同じ範囲(比べる用)', '', async ({ page, h }) => {
  await h.clickCell('L0001', 'price')
  await h.clickCell('L0004', 'status', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(400)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/R4-light.html`, clip['text/html'] ?? '')
  return { html: summarizeHtml(clip['text/html']), same: null }
})

await test('R5 見出しの行つきコピーをすぐ貼り直す / 並べ替えの後に貼る', '', async ({ page, h }) => {
  await h.clickCell('L0002', 'note')
  await h.clickCell('L0003', 'note', { shift: true })
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  await h.clickCell('L0010', 'note')
  await page.keyboard.press('Control+v')
  await h.wait(400)
  const immediate = [await h.text('L0010', 'note'), await h.text('L0011', 'note'), await h.text('L0012', 'note')]
  // 並べ替え: 備考の列のメニューから昇順(見出しの右クリックは使わず、ハンドルの applyState で)
  await page.evaluate(() => window.__purchase.applyState({ sort: [{ columnKey: 'poNo', direction: 'desc' }] }))
  await h.wait(500)
  const firstKey = await page.evaluate(() => document.querySelector('[data-pane="center"].ssg-body-row[data-row-key^="L"]')?.getAttribute('data-row-key'))
  const keys = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key^="L"]')].slice(0, 4).map((r) => r.getAttribute('data-row-key')))
  await h.clickCell(keys[1], 'note')
  await page.keyboard.press('Control+v')
  await h.wait(400)
  const afterSort = [await h.text(keys[1], 'note'), await h.text(keys[2], 'note'), await h.text(keys[3], 'note')]
  // 数値の列へ(見出しの文字「数量」が数値の列に入るか)
  await page.evaluate(() => window.__purchase.applyState({ sort: [] }))
  await h.wait(400)
  await page.evaluate(() => window.__purchase.scrollToRow(0))
  await h.wait(400)
  await h.clickCell('L0002', 'qty')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  await page.evaluate(() => window.__purchase.applyState({ sort: [{ columnKey: 'poNo', direction: 'asc' }] }))
  await h.wait(500)
  await page.evaluate(() => window.__purchase.scrollToRow(0))
  await h.wait(400)
  await h.clickCell('L0005', 'qty')
  await page.keyboard.press('Control+v')
  await h.wait(400)
  const qtyAfterSort = [await h.text('L0005', 'qty'), await h.text('L0006', 'qty')]
  const rows = await page.evaluate(() => window.__rowsPurchase.filter((r) => ['L0005', 'L0006'].includes(r.id)).map((r) => ({ id: r.id, qty: r.qty })))
  return { tsv: clip['text/plain'], immediate, firstKey, keys, afterSort, qtyAfterSort, rows, invalid: await page.evaluate(() => window.__purchase.getInvalidCells()) }
})

await test('R6 Ctrl+X(excelShortcuts)と書式つき', '', async ({ page, h }) => {
  await h.clickCell('L0002', 'note')
  await h.clickCell('L0003', 'note', { shift: true })
  await page.keyboard.press('Control+x')
  await h.wait(400)
  const clip = await h.readClipboard()
  await h.clickCell('L0010', 'note')
  await page.keyboard.press('Control+v')
  await h.wait(500)
  return { tsv: clip['text/plain'], html: summarizeHtml(clip['text/html']), htmlRaw: (clip['text/html'] ?? '').replace(/style="[^"]*"/g, 'S').slice(0, 600), after: { L0002: await h.text('L0002', 'note'), L0003: await h.text('L0003', 'note'), L0010: await h.text('L0010', 'note'), L0011: await h.text('L0011', 'note') } }
})

await test('R7 全部(Ctrl+A)をコピー', '', async ({ page, h }) => {
  await h.clickCell('L0002', 'note')
  await page.keyboard.press('Control+a')
  const t0 = Date.now()
  await page.keyboard.press('Control+c')
  await page.waitForFunction(() => window.__clip.length > 0, null, { timeout: 10000 })
  const ms = Date.now() - t0
  await h.wait(300)
  const clip = await h.readClipboard()
  return { ms, lines: clip['text/plain'].split('\n').length, html: summarizeHtml(clip['text/html']), firstLines: clip['text/plain'].split('\n').slice(0, 3) }
})

await test('R8 入力行・固定行・合計行をまたぐ範囲', '', async ({ page, h }) => {
  // 最後の行から入力行まで広げる
  await page.evaluate(() => window.__purchase.scrollToRow(299))
  await h.wait(500)
  await h.clickCell('L0299', 'item')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  return { tsv: clip['text/plain'], html: summarizeHtml(clip['text/html']) }
})

fs.writeFileSync(`${out}/copy-results.json`, JSON.stringify(results, null, 1))
