// 点検スクリプトの共通部品
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

export async function open(url, opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1800, height: 820 },
    deviceScaleFactor: opts.dpr ?? 1,
    colorScheme: opts.colorScheme ?? 'light',
    forcedColors: opts.forcedColors,
    hasTouch: opts.hasTouch,
    isMobile: opts.isMobile,
  })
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
    window.__keys = []
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey) window.__keys.push({ key: event.key, prevented: event.defaultPrevented })
    })
  })
  const page = await context.newPage()
  const consoleMsgs = []
  page.on('console', (msg) => {
    const text = msg.text()
    if (/\[vite\]|React DevTools/.test(text)) return
    consoleMsgs.push({ type: msg.type(), text: text.slice(0, 800) })
  })
  page.on('pageerror', (err) => consoleMsgs.push({ type: 'pageerror', text: String(err) }))
  await page.goto(url)
  return { browser, context, page, consoleMsgs }
}

export const sel = (rowKey, colKey, pane = 'center') => `[data-pane="${pane}"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`

export function helpers(page) {
  const wait = (ms) => page.waitForTimeout(ms)
  async function clickCell(rowKey, colKey, opts = {}) {
    const loc = page.locator(sel(rowKey, colKey, opts.pane)).first()
    await loc.scrollIntoViewIfNeeded().catch(() => {})
    const box = await loc.boundingBox()
    if (!box) throw new Error(`cell not found ${rowKey} ${colKey}`)
    if (opts.shift) await page.keyboard.down('Shift')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: opts.double ? 2 : 1 })
    if (opts.shift) await page.keyboard.up('Shift')
    await wait(120)
  }
  const text = (rowKey, colKey, pane) => page.locator(sel(rowKey, colKey, pane)).first().textContent()
  const findBar = () =>
    page.evaluate(() => {
      const bar = document.querySelector('.ssg-find-bar')
      if (!bar) return null
      const status = [...bar.querySelectorAll('[aria-live], [role="status"]')].map((e) => e.textContent)
      return {
        count: bar.querySelector('.ssg-find-bar-count')?.textContent,
        inputs: [...bar.querySelectorAll('input')].map((i) => ({ label: i.getAttribute('aria-label'), value: i.type === 'checkbox' ? i.checked : i.value })),
        buttons: [...bar.querySelectorAll('button')].map((b) => ({ label: b.getAttribute('aria-label') ?? b.textContent, text: b.textContent, disabled: b.disabled })),
        status,
        text: bar.textContent,
        marks: document.querySelectorAll('.ssg-find-mark').length,
        current: document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null,
        currentCol: document.querySelector('.ssg-find-mark--current')?.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') ?? null,
        active: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.className ?? null,
      }
    })
  const takeLog = () =>
    page.evaluate(() => {
      const out = { log: window.__log ?? [], clip: window.__clip ?? [], keys: window.__keys ?? [], server: window.__serverLog ?? [] }
      window.__log = []
      window.__clip = []
      window.__keys = []
      return out
    })
  const readClipboard = () =>
    page.evaluate(async () => {
      const items = await navigator.clipboard.read()
      const out = {}
      for (const item of items) for (const t of item.types) out[t] = await (await item.getType(t)).text()
      return out
    })
  return { wait, clickCell, text, findBar, takeLog, readClipboard }
}
