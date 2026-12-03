// 1.11.0 → 候補の上げで同じ操作をして、結果を JSON とスクリーンショットに残す。
// node scenario.mjs <出力ディレクトリ> [base URL]
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
import fs from 'node:fs'
import path from 'node:path'

const outDir = process.argv[2]
const base = process.argv[3] ?? 'http://localhost:5666/'
fs.mkdirSync(outDir, { recursive: true })

const result = { steps: [], console: [], pageErrors: [] }
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1800, height: 820 }, deviceScaleFactor: 1 })
await context.grantPermissions(['clipboard-read', 'clipboard-write'])
await context.addInitScript(() => {
  window.__clip = []
  const cb = navigator.clipboard
  const origWriteText = cb.writeText.bind(cb)
  const origWrite = cb.write.bind(cb)
  cb.writeText = (text) => {
    window.__clip.push({ method: 'writeText', text })
    return origWriteText(text)
  }
  cb.write = async (items) => {
    const entry = { method: 'write', items: [] }
    window.__clip.push(entry)
    for (const item of items) {
      const types = {}
      for (const type of item.types) types[type] = await (await item.getType(type)).text()
      entry.items.push(types)
    }
    return origWrite(items)
  }
  document.addEventListener('copy', (event) => {
    window.__clip.push({ method: 'copy-event', defaultPrevented: event.defaultPrevented })
  })
  window.__keys = []
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey) window.__keys.push({ key: event.key, prevented: event.defaultPrevented })
  })
})

const page = await context.newPage()
page.on('console', (msg) => result.console.push({ type: msg.type(), text: msg.text().slice(0, 600) }))
page.on('pageerror', (err) => result.pageErrors.push(String(err)))

const wait = (ms) => page.waitForTimeout(ms)
const sel = (rowKey, colKey, pane = 'center') => `[data-pane="${pane}"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`

async function clickCell(rowKey, colKey, opts = {}) {
  const box = await page.locator(sel(rowKey, colKey, opts.pane)).first().boundingBox()
  if (!box) throw new Error(`cell not found ${rowKey} ${colKey}`)
  if (opts.shift) await page.keyboard.down('Shift')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: opts.double ? 2 : 1 })
  if (opts.shift) await page.keyboard.up('Shift')
  await wait(120)
}

async function digest(rowKeys, colKeys) {
  return page.evaluate(
    ({ rowKeys, colKeys }) => {
      const out = {}
      for (const rk of rowKeys) {
        const row = {}
        for (const ck of colKeys) {
          const el = document.querySelector(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`)
          row[ck] = el ? { text: el.textContent, cls: el.className, aria: el.getAttribute('aria-describedby') ? 'desc' : '' } : null
        }
        const header = document.querySelector(`[data-pane="left"][data-row-key="${rk}"] .ssg-row-header-cell`)
        row.__header = header ? { text: header.textContent, cls: header.className } : null
        out[rk] = row
      }
      return out
    },
    { rowKeys, colKeys },
  )
}

async function snap(name) {
  const file = path.join(outDir, `${name}.png`)
  await page.screenshot({ path: file })
  return file
}

async function takeLog() {
  return page.evaluate(() => {
    const out = { log: window.__log ?? [], clip: window.__clip ?? [], keys: window.__keys ?? [], server: window.__serverLog ?? [] }
    window.__log = []
    window.__clip = []
    window.__keys = []
    return out
  })
}

async function step(name, fn) {
  try {
    const extra = await fn()
    const logs = await takeLog()
    result.steps.push({ name, ...logs, extra: extra ?? null })
  } catch (error) {
    result.steps.push({ name, error: String(error) })
  }
}

const findBar = () =>
  page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar')
    if (!bar) return null
    return {
      count: bar.querySelector('.ssg-find-bar-count')?.textContent,
      value: bar.querySelector('input')?.value,
      html: bar.outerHTML.replace(/style="[^"]*"/g, ''),
      marks: document.querySelectorAll('.ssg-find-mark').length,
      current: document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null,
      currentCol: document.querySelector('.ssg-find-mark--current')?.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') ?? null,
      active: document.activeElement?.className ?? null,
    }
  })

const COLS = ['kind', 'supplier', 'item', 'category', 'dept', 'qty', 'price', 'amount', 'status', 'tags', 'due', 'note']
const KEYS = Array.from({ length: 14 }, (_, i) => `L${String(i + 1).padStart(4, '0')}`)

// ---------- 発注明細 ----------
await page.goto(base + '#purchase')
await page.waitForSelector('[data-row-key="L0001"]')
await wait(500)
result.initial = await digest(KEYS, COLS)
await snap('purchase-initial')

await step('copy-range', async () => {
  await clickCell('L0002', 'item')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await wait(200)
  return { clipboard: await page.evaluate(() => navigator.clipboard.readText()) }
})
await step('copy-range-snap', async () => ({ snap: await snap('purchase-copied') }))

await step('paste', async () => {
  await clickCell('L0005', 'item')
  await page.keyboard.press('Control+v')
  await wait(300)
  return { digest: await digest(['L0005'], COLS) }
})

await step('cut-paste', async () => {
  await clickCell('L0006', 'note')
  await page.keyboard.press('Control+x')
  await wait(200)
  await clickCell('L0013', 'note')
  await page.keyboard.press('Control+v')
  await wait(300)
  return { digest: await digest(['L0006', 'L0013'], ['note']) }
})

await step('fill-down-ctrl-d', async () => {
  await clickCell('L0013', 'qty')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Control+d')
  await wait(300)
  return { digest: await digest(['L0013', 'L0014', 'L0015'], ['qty', 'amount']) }
})

await step('fill-handle', async () => {
  await clickCell('L0011', 'price')
  const handle = await page.locator('.ssg-fill-handle').first().boundingBox()
  if (!handle) return { error: 'no fill handle' }
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 36 * 2 + 10, { steps: 6 })
  await page.mouse.up()
  await wait(400)
  return { digest: await digest(['L0011', 'L0012', 'L0013'], ['price', 'amount']) }
})

await step('edit-supplier-free-text', async () => {
  await clickCell('L0014', 'supplier')
  await page.keyboard.press('F2')
  await wait(200)
  await page.keyboard.press('Control+a')
  await page.keyboard.type('横浜商会')
  await wait(400)
  await page.keyboard.press('Enter')
  await wait(300)
  return { digest: await digest(['L0014'], ['supplier']) }
})

await step('edit-item-reject', async () => {
  await clickCell('L0013', 'item')
  await page.keyboard.press('Delete')
  await wait(200)
  await clickCell('L0015', 'item')
  await page.keyboard.press('F2')
  await wait(200)
  await page.keyboard.type('とても長い品名とても長い品名とても長い品名')
  await page.keyboard.press('Enter')
  await wait(300)
  return { digest: await digest(['L0013', 'L0015'], ['item']), active: await page.evaluate(() => document.activeElement?.className) }
})

await step('escape-editor', async () => {
  await page.keyboard.press('Escape')
  await wait(200)
  return { digest: await digest(['L0015'], ['item']) }
})

await step('undo-twice', async () => {
  await page.keyboard.press('Control+z')
  await wait(200)
  await page.keyboard.press('Control+z')
  await wait(300)
  return { digest: await digest(KEYS, COLS) }
})

await step('ctrl-h', async () => {
  await clickCell('L0003', 'item')
  await page.keyboard.press('Control+h')
  await wait(300)
  return { findBar: await findBar() }
})

await step('find', async () => {
  await clickCell('L0003', 'item')
  await page.keyboard.press('Control+f')
  await wait(200)
  await page.keyboard.type('大阪支店')
  await wait(500)
  const first = await findBar()
  await page.keyboard.press('Enter')
  await wait(300)
  const second = await findBar()
  await page.keyboard.press('Shift+Enter')
  await wait(300)
  const back = await findBar()
  await snap('purchase-find')
  return { first, second, back }
})

await step('find-esc', async () => {
  await page.keyboard.press('Escape')
  await wait(300)
  return { findBar: await findBar(), active: await page.evaluate(() => document.activeElement?.className) }
})

await step('find-button-then-esc', async () => {
  await page.getByRole('button', { name: '検索', exact: true }).click()
  await wait(300)
  await page.keyboard.type('東京')
  await wait(500)
  const opened = await findBar()
  // ↓ ボタンにフォーカスして Esc(1.11.0 では閉じなかったと CHANGELOG)
  const next = await page.locator('.ssg-find-bar button[aria-label="次のヒットへ"]').boundingBox()
  await page.mouse.click(next.x + next.width / 2, next.y + next.height / 2)
  await wait(200)
  await page.keyboard.press('Escape')
  await wait(300)
  return { opened, afterEsc: await findBar() }
})

await step('new-row', async () => {
  await page.keyboard.press('Escape')
  await clickCell('L0003', 'item')
  await page.keyboard.press('Escape')
  await wait(200)
  await page.getByRole('button', { name: '行を追加' }).click()
  await wait(300)
  await page.keyboard.press('F2')
  await wait(200)
  await page.keyboard.type('新しい仕入先')
  await page.keyboard.press('Tab')
  await wait(200)
  await page.keyboard.press('F2')
  await wait(200)
  await page.keyboard.type('新しい品名')
  await page.keyboard.press('Enter')
  await wait(400)
  return {
    focus: await page.evaluate(() => document.activeElement?.className),
    newRows: await page.evaluate(() =>
      [...document.querySelectorAll('[data-pane="center"][data-ssg-new-row], [data-pane="center"].ssg-body-row--added')].map((r) => ({
        key: r.getAttribute('data-row-key'),
        cls: r.className,
        state: r.getAttribute('data-ssg-new-row'),
        text: r.textContent,
      })),
    ),
  }
})

await step('changes-before-save', async () => {
  return {
    changes: await page.evaluate(() => {
      const c = window.__purchase.getChanges()
      return { rows: c.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys })), added: c.added?.map((a) => a.rowKey), removed: c.removed?.map((a) => a.rowKey), rowCount: c.rowCount, cellCount: c.cellCount }
    }),
    unsaved: await page.getByTestId('unsaved').textContent(),
    invalid: await page.evaluate(() => window.__purchase.getInvalidCells()),
  }
})
await step('snap-before-save', async () => ({ snap: await snap('purchase-before-save') }))

await step('save-1', async () => {
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('[data-testid="message"]')?.textContent?.includes('保存中'), null, { timeout: 5000 })
  return { message: await page.getByTestId('message').textContent(), unsaved: await page.getByTestId('unsaved').textContent() }
})

await step('save-fail', async () => {
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, -200000)
  await wait(500)
  await clickCell('L0004', 'note')
  await page.keyboard.press('F2')
  await page.keyboard.press('Control+a')
  await page.keyboard.type('失敗テスト')
  await page.keyboard.press('Enter')
  await wait(200)
  await page.evaluate(() => (window.__failNextSave = true))
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('[data-testid="message"]')?.textContent?.includes('保存中'), null, { timeout: 5000 })
  return { message: await page.getByTestId('message').textContent(), unsaved: await page.getByTestId('unsaved').textContent() }
})

await step('final-digest', async () => ({ digest: await digest(KEYS, COLS), changes: await page.evaluate(() => {
  const c = window.__purchase.getChanges()
  return { rows: c.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys, row: r.row, original: r.original })), added: c.added?.map((a) => a.row), removed: c.removed?.map((a) => a.rowKey) }
}) }))
await snap('purchase-final')

// ---------- 部署予算 ----------
await page.goto(base + '#tree')
await page.reload()
await page.waitForSelector('[data-row-key="hq"]')
await wait(400)
await step('tree-copy-parent', async () => {
  await clickCell('hq-1', 'budget')
  await page.keyboard.press('Control+c')
  await wait(200)
  return { clipboard: await page.evaluate(() => navigator.clipboard.readText()) }
})
await step('tree-find', async () => {
  await page.keyboard.press('Control+f')
  await page.keyboard.type('チームA')
  await wait(600)
  const a = await findBar()
  await page.keyboard.press('Enter')
  await wait(400)
  const b = await findBar()
  await snap('tree-find')
  return { a, b }
})
await step('tree-paste-parent', async () => {
  await page.keyboard.press('Escape')
  await clickCell('hq-1', 'budget')
  await page.evaluate(() => navigator.clipboard.writeText('999'))
  await page.keyboard.press('Control+v')
  await wait(300)
  return { digest: await digest(['hq-1'], ['budget']) }
})

// ---------- 売上(行グループ)----------
await page.goto(base + '#group')
await page.reload()
await page.waitForSelector('.ssg-body-row')
await wait(400)
await step('group-find', async () => {
  const first = page.locator('[data-pane="center"].ssg-body-row:not(.ssg-group-row) [data-ssg-col-key="product"]').first()
  const box = await first.boundingBox()
  await page.mouse.click(box.x + 10, box.y + 10)
  await page.keyboard.press('Control+f')
  await page.keyboard.type('東京')
  await wait(600)
  await snap('group-find')
  return { bar: await findBar() }
})
await step('group-copy', async () => {
  await page.keyboard.press('Escape')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await wait(200)
  return { clipboard: await page.evaluate(() => navigator.clipboard.readText()) }
})

// ---------- 見積書(ラベル行)----------
await page.goto(base + '#label')
await page.reload()
await page.waitForSelector('[data-row-key="q1"]')
await wait(400)
await step('label-copy', async () => {
  await clickCell('q2', 'name')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await wait(200)
  await snap('label-copy')
  return { clipboard: await page.evaluate(() => navigator.clipboard.readText()) }
})
await step('label-find', async () => {
  await page.keyboard.press('Control+f')
  await page.keyboard.type('東京')
  await wait(600)
  return { bar: await findBar() }
})

// ---------- 受注(サーバー)----------
await page.goto(base + '#server')
await page.reload()
await page.waitForSelector('[data-row-key="1"]', { timeout: 10000 })
await wait(600)
await step('server-copy', async () => {
  await clickCell('1', 'customer')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+c')
  await wait(200)
  return { clipboard: await page.evaluate(() => navigator.clipboard.readText()) }
})
await step('server-edit', async () => {
  await clickCell('2', 'memo')
  await page.keyboard.press('F2')
  await page.keyboard.type('東京へ変更')
  await page.keyboard.press('Enter')
  await wait(1200)
  return { digest: await digest(['2'], ['memo']) }
})
await step('server-find', async () => {
  await clickCell('3', 'memo')
  await page.keyboard.press('Control+f')
  await page.keyboard.type('東京')
  await wait(600)
  await snap('server-find')
  return { bar: await findBar() }
})
await step('server-ctrl-h', async () => {
  await page.keyboard.press('Escape')
  await clickCell('3', 'memo')
  await page.keyboard.press('Control+h')
  await wait(200)
  return { bar: await findBar() }
})

fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 1))
await browser.close()
console.log('done', outDir, 'steps', result.steps.length, 'errors', result.steps.filter((s) => s.error).length, 'pageErrors', result.pageErrors.length)
