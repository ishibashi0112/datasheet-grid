// ツリー・行グループ・ラベル行・サーバーの表で置換とコピー
import { open, helpers } from './lib.mjs'
import fs from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5666/'
const only = process.argv[3]
const out = process.env.OUT ?? '../out/p2'
const results = {}

async function test(name, hash, ready, fn) {
  if (only && !name.includes(only)) return
  const { page, browser, consoleMsgs } = await open(base + hash)
  const h = helpers(page)
  await page.waitForSelector(ready, { timeout: 15000 })
  await h.wait(500)
  let res
  try {
    res = await fn({ page, h })
  } catch (error) {
    res = { error: String(error).slice(0, 600) }
  }
  const logs = await h.takeLog()
  res.onRowsChange = logs.log.filter((l) => l.event === 'onRowsChange').length
  res.console = consoleMsgs
  results[name] = res
  console.log('\n##', name)
  console.log(JSON.stringify(res, null, 1).slice(0, 4000))
  await browser.close()
}
async function clickButton(page, name) {
  const b = await page.locator('.ssg-find-bar button').filter({ hasText: new RegExp(`^${name}$`) }).first().boundingBox()
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
}
async function setInput(page, label, value) {
  const b = await page.locator(`.ssg-find-bar input[aria-label="${label}"]`).boundingBox()
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await page.keyboard.press('Control+a')
  if (value === '') await page.keyboard.press('Delete')
  else await page.keyboard.type(value)
  await page.waitForTimeout(500)
}
const diff = (a, b, key = 'id') => {
  const m = new Map(b.map((r) => [r[key], r]))
  const out = []
  for (const r of a) for (const k of Object.keys(r)) if (JSON.stringify(r[k]) !== JSON.stringify(m.get(r[key])?.[k])) out.push(`${r[key]}.${k}: ${r[k]} → ${m.get(r[key])?.[k]}`)
  return out
}

await test('tree 置換', '#tree', '[data-row-key="hq"]', async ({ page, h }) => {
  const rows0 = await page.evaluate(() => window.__treeRows)
  await h.clickCell('hq', 'manager')
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type('チームA')
  await h.wait(600)
  const bar0 = await h.findBar()
  const visibleBefore = await page.evaluate(() => document.querySelectorAll('[data-pane="center"][data-row-key^="hq-1-"]').length)
  await setInput(page, '置換後の文字', 'チームα')
  await clickButton(page, '置換')
  await h.wait(500)
  const bar1 = await h.findBar()
  const d1 = diff(rows0, await page.evaluate(() => window.__treeRows))
  const visibleAfterOne = await page.evaluate(() => document.querySelectorAll('[data-pane="center"][data-row-key^="hq-1-"]').length)
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar2 = await h.findBar()
  const rows2 = await page.evaluate(() => window.__treeRows)
  const d2 = diff(rows0, rows2)
  await page.screenshot({ path: `${out}/tree-replace.png` })
  // 東京 → 大阪(親の自分の値・閉じた中の子)
  await setInput(page, '検索文字列', '東京')
  const bar3 = await h.findBar()
  await setInput(page, '置換後の文字', '大阪')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const bar4 = await h.findBar()
  const d4 = diff(rows2, await page.evaluate(() => window.__treeRows))
  // 集計のセルの文字(親の予算)
  await setInput(page, '検索文字列', '3,074,070')
  const bar5 = await h.findBar()
  await page.keyboard.press('Escape')
  await h.wait(200)
  const undoBefore = await page.evaluate(() => window.__tree.getChanges().cellCount)
  await page.keyboard.press('Control+z')
  await h.wait(400)
  const undoAfter = await page.evaluate(() => window.__tree.getChanges().cellCount)
  return {
    bar0: bar0.count,
    visibleBefore,
    one: { bar: bar1.count, msg: bar1.status[1], changed: d1, visibleAfterOne },
    all: { bar: bar2.count, msg: bar2.status[1], changed: d2.length },
    tokyo: { before: bar3.count, msg: bar4.status[1], changed: d4.length, sample: d4.slice(0, 4), parentChanged: d4.filter((x) => /^(hq|east|west)-\d\.note/.test(x)).length },
    aggregateSearch: bar5.count,
    undo: { before: undoBefore, after: undoAfter },
  }
})

await test('tree コピー(親の集計・書式つき)', '#tree', '[data-row-key="hq"]', async ({ page, h }) => {
  await h.clickCell('hq-1', 'name')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/tree-copy.html`, clip['text/html'] ?? '')
  return { text: clip['text/plain'], html: (clip['text/html'] ?? '').slice(0, 2500) }
})

await test('group 置換(開いた / 閉じたグループ)', '#group', '.ssg-body-row', async ({ page, h }) => {
  const rows0 = await page.evaluate(() => window.__groupRows)
  const first = await page.locator('[data-pane="center"].ssg-body-row:not(.ssg-group-row) [data-ssg-col-key="product"]').first().boundingBox()
  await page.mouse.click(first.x + 10, first.y + 10)
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type('関東')
  await h.wait(500)
  const groupLabelHits = (await h.findBar()).count
  await setInput(page, '検索文字列', '東京')
  const openCount = (await h.findBar()).count
  // すべて閉じる
  await page.getByRole('button', { name: 'すべて閉じる' }).click()
  await h.wait(500)
  const closedBar = await h.findBar()
  await setInput(page, '置換後の文字', '横浜')
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const closedAfter = await h.findBar()
  const dClosed = diff(rows0, await page.evaluate(() => window.__groupRows))
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await h.wait(500)
  await setInput(page, '検索文字列', '東京')
  const reopened = (await h.findBar()).count
  await clickButton(page, 'すべて置換')
  await h.wait(1500)
  const openedAfter = await h.findBar()
  const dOpen = diff(rows0, await page.evaluate(() => window.__groupRows))
  const totalRow = await page.evaluate(() => document.querySelector('.ssg-total-row')?.textContent)
  await page.screenshot({ path: `${out}/group-replace.png` })
  return {
    groupLabelHits,
    openCount,
    closed: { bar: closedBar?.count, open: !!closedBar, after: closedAfter?.status, changed: dClosed.length },
    reopened,
    opened: { after: openedAfter?.status, changed: dOpen.length, cols: [...new Set(dOpen.map((x) => x.split('.')[1].split(':')[0]))] },
    totalRow,
  }
})

await test('group コピー(グループ行をまたぐ・書式つき)', '#group', '.ssg-body-row', async ({ page, h }) => {
  const groupRow = await page.locator('[data-pane="center"].ssg-body-row').first().boundingBox()
  // グループ行の次の行から下へ 3 行・右へ 2 列
  const rowsLoc = page.locator('[data-pane="center"].ssg-body-row:not(.ssg-group-row) [data-ssg-col-key="rep"]')
  const b = await rowsLoc.first().boundingBox()
  await page.mouse.click(b.x + 10, b.y + 10)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  return { groupRowY: groupRow?.y, text: clip['text/plain'], html: (clip['text/html'] ?? '').replace(/style="[^"]*"/g, 'S').slice(0, 1500) }
})

await test('label 置換とコピー', '#label', '[data-row-key="q1"]', async ({ page, h }) => {
  const rows0 = await page.evaluate(() => window.__labelRows)
  await h.clickCell('q1', 'memo')
  await page.keyboard.press('Control+h')
  await h.wait(200)
  await page.keyboard.type('東京')
  await h.wait(500)
  const bar0 = await h.findBar()
  await setInput(page, '置換後の文字', '横浜')
  await clickButton(page, 'すべて置換')
  await h.wait(1200)
  const bar1 = await h.findBar()
  const d = diff(rows0, await page.evaluate(() => window.__labelRows))
  await page.keyboard.press('Escape')
  await h.clickCell('q2', 'name')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  fs.writeFileSync(`${out}/label-copy.html`, clip['text/html'] ?? '')
  return { bar0: bar0.count, msg: bar1.status[1], changed: d, labelChanged: d.filter((x) => x.startsWith('label')).length, text: clip['text/plain'], html: (clip['text/html'] ?? '').replace(/style="[^"]*"/g, 'S').slice(0, 1500) }
})

await test('server 置換(開発時の警告・検索だけ)', '#server', '[data-row-key="1"]', async ({ page, h }) => {
  await h.clickCell('1', 'memo')
  await page.keyboard.press('Control+h')
  await h.wait(300)
  const ctrlH = await h.findBar()
  const keys = await page.evaluate(() => window.__keys)
  await page.keyboard.press('Escape')
  await h.wait(200)
  await page.evaluate(() => window.__server.openFind({ query: '東京', replace: true }))
  await h.wait(800)
  const opened = await h.findBar()
  const result = await page.evaluate(() => window.__server.replaceAll('大阪'))
  const next = await page.evaluate(() => window.__server.replaceNext('大阪'))
  await page.keyboard.press('Escape')
  await h.clickCell('1', 'customer')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await h.wait(300)
  const clip = await h.readClipboard()
  return { ctrlH: ctrlH && { buttons: ctrlH.buttons.map((b) => b.label), inputs: ctrlH.inputs.map((i) => i.label) }, keys, opened: opened && { count: opened.count, inputs: opened.inputs.map((i) => i.label) }, result, next, text: clip['text/plain'], html: (clip['text/html'] ?? '').replace(/style="[^"]*"/g, 'S').slice(0, 800) }
})

fs.writeFileSync(`${out}/others-results.json`, JSON.stringify(results, null, 1))
