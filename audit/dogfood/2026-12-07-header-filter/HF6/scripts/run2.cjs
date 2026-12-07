// 欄を使わない表の追加の比較(フィルター画面の中身・画面の中のキー・見出しのマウス・スクロール・狭い幅・ツールパネルで直す)
const { chromium } = require('playwright')
const { makeRecorder, cellSel, firstRowKey, clickCell, openFilter } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const outDir = process.argv[3]
  const base = `http://localhost:${port}/`
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const { snap } = makeRecorder(page, outDir)
  const errors = []
  const step = async (name, fn) => {
    try { await fn() } catch (e) {
      errors.push(`${name}: ${e.message.split('\n')[0]}`)
      console.log('STEP ERROR', name, e.message.split('\n')[0])
      await page.keyboard.press('Escape').catch(() => {})
    }
  }
  const gotoScene = async (q) => {
    await page.goto(base + '?' + q)
    await page.evaluate(() => localStorage.clear())
    await page.goto(base + '?' + q)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(800)
  }
  const KEYS = ['code', 'name', 'category', 'warehouse', 'price', 'stock', 'arrival', 'updated', 'owner', 'rank']
  const focusTrail = async (keys) => {
    const out = []
    for (const k of keys) {
      await page.keyboard.press(k)
      await page.waitForTimeout(80)
      out.push(await page.evaluate(() => { const a = document.activeElement; return `${a.tagName}|${a.getAttribute('aria-label') ?? ''}|${(a.textContent ?? '').slice(0, 12)}|${a.className?.toString().split(' ')[0] ?? ''}` }))
    }
    await page.evaluate((t) => window.__log.push({ type: 'focusTrail', value: t }), out)
  }

  await gotoScene('scene=client')
  // e01: 何も掛けていない状態で、種類ごとのフィルター画面を開いた中身
  for (const k of KEYS) {
    await step('e01-' + k, async () => {
      await openFilter(page, k, '1')
      await snap('e01-open-' + k)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
    })
  }
  // e02: 1.16 の形の記述子を applyState で入れてから、種類ごとに開いた中身(記述子 → 画面)
  await step('e02-apply', async () => {
    await page.getByRole('button', { name: '条件をまとめて入れる' }).click()
    await page.waitForTimeout(400)
  })
  for (const k of KEYS) {
    await step('e02-' + k, async () => {
      const key = await firstRowKey(page)
      await openFilter(page, k, key)
      await snap('e02-applied-' + k)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
    })
  }
  // e03: フィルター画面の中の Tab / Shift+Tab / Esc とフォーカスの戻り
  await step('e03', async () => {
    const key = await firstRowKey(page)
    await openFilter(page, 'stock', key)
    await focusTrail(['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab'])
    await page.keyboard.press('Escape')
    await snap('e03-popover-keys')
    await openFilter(page, 'code', key)
    await focusTrail(['Tab', 'Tab', 'Tab', 'Shift+Tab'])
    await page.keyboard.press('Escape')
    await snap('e03-popover-keys-text')
  })
  // e04: 見出しのマウス(⋮ のメニュー・見出しを押して並び替え・Shift で 2 つ目)
  await step('e04', async () => {
    await page.getByRole('button', { name: '条件を外す' }).click()
    const h = page.locator('.ssg-header-cell[data-ssg-col-key="price"]').first()
    await h.hover()
    await page.waitForTimeout(250)
    await snap('e04-hover')
    await page.getByRole('button', { name: '単価 の列メニュー' }).click()
    await snap('e04-menu-mouse')
    await page.getByRole('menuitem', { name: 'フィルター…' }).click()
    await page.waitForTimeout(400)
    await snap('e04-filter-from-menu')
    await page.keyboard.press('Escape')
    const hb = await h.boundingBox()
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2)
    await snap('e04-sort-click')
    const s = await page.locator('.ssg-header-cell[data-ssg-col-key="stock"]').first().boundingBox()
    await page.keyboard.down('Shift')
    await page.mouse.click(s.x + 20, s.y + s.height / 2)
    await page.keyboard.up('Shift')
    await snap('e04-sort-shift')
  })
  // e05: 縦横にスクロールしたときの見出しとの位置
  await step('e05', async () => {
    const sc = page.locator('.ssg-scroll-container').first()
    await sc.hover()
    await page.mouse.wheel(0, 3000)
    await snap('e05-scroll-down')
    await page.mouse.wheel(600, 0)
    await snap('e05-scroll-right')
    await page.keyboard.press('Control+Home')
    await snap('e05-ctrl-home')
  })
  // e06: キーで動く(PageDown / Ctrl+End / Home / ↑ で 1 行目から固定行へ)
  await step('e06', async () => {
    await page.keyboard.press('Escape')
    await clickCell(page, 'stock', await firstRowKey(page))
    await page.keyboard.press('PageDown')
    await snap('e06-pagedown')
    await page.keyboard.press('Control+End')
    await snap('e06-ctrl-end')
    await page.keyboard.press('Control+Home')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await snap('e06-up-from-first')
    await page.keyboard.press('Alt+ArrowDown')
    await snap('e06-alt-down-menu')
    await page.keyboard.press('Escape')
  })
  // e07: ツールパネルで条件を直す・足す
  await step('e07', async () => {
    await page.getByRole('button', { name: '条件をまとめて入れる' }).click()
    await page.getByRole('button', { name: 'フィルターの管理' }).click()
    await page.waitForTimeout(400)
    const panel = page.getByRole('dialog', { name: 'ツールパネル' })
    await panel.getByRole('button', { name: '単価 のフィルターを編集' }).click()
    await page.waitForTimeout(400)
    await snap('e07-edit-from-panel')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    await page.getByRole('combobox', { name: 'フィルターを追加する列を選択' }).selectOption({ label: 'ランク' })
    await page.waitForTimeout(400)
    await snap('e07-add-from-panel')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    await panel.getByRole('button', { name: '在庫 のフィルターをクリア' }).click()
    await snap('e07-clear-from-panel')
    await page.keyboard.press('Escape')
  })
  // e08: チップを押して画面を開く
  await step('e08', async () => {
    await page.keyboard.press('Escape')
    const chip = page.locator('.ssg-filter-chip, .ssg-chip').filter({ hasText: '単価' }).first()
    await chip.click()
    await page.waitForTimeout(400)
    await snap('e08-chip-open')
    await page.keyboard.press('Escape')
  })
  // e09: 狭い幅
  await step('e09', async () => {
    await page.setViewportSize({ width: 760, height: 700 })
    await snap('e09-narrow')
    await page.setViewportSize({ width: 1400, height: 900 })
    await snap('e09-wide-again')
  })
  // e10: ページ送りの 2 ページ目の 1 行目から ↑
  await gotoScene('scene=client&paged=1')
  await step('e10', async () => {
    await page.getByRole('button', { name: 'ページ 2' }).click()
    await page.waitForTimeout(300)
    const key = await firstRowKey(page)
    await clickCell(page, 'price', key)
    await page.keyboard.press('ArrowUp')
    await snap('e10-page2-up')
    await page.keyboard.press('Shift+Tab')
    await snap('e10-shift-tab-out')
  })
  // e11: サーバーの表で set の画面と条件
  await gotoScene('scene=server')
  await step('e11', async () => {
    await page.waitForTimeout(1200)
    const key = await firstRowKey(page)
    await openFilter(page, 'category', key)
    await snap('e11-server-set-open', { wait: 1200 })
    await page.keyboard.press('Escape')
    await openFilter(page, 'warehouse', await firstRowKey(page))
    await page.locator('.ssg-filter-popover select').first().selectOption({ label: '東京' })
    await page.locator('.ssg-filter-popover').getByRole('button', { name: '適用' }).click()
    await snap('e11-server-select', { wait: 1800 })
    await openFilter(page, 'arrival', await firstRowKey(page))
    await page.locator('.ssg-filter-popover select[aria-label="条件の演算子"]').selectOption({ label: '範囲' })
    await page.waitForTimeout(300)
    await snap('e11-server-date-range-open')
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: { name: { kind: 'textSet', condition: { mode: 'endsWith', value: '黒' }, set: null }, updated: { kind: 'date', value: '2026-05' } } } }))
    await snap('e11-server-applystate', { wait: 1800 })
  })
  console.log('errors:', JSON.stringify(errors))
  require('fs').writeFileSync(outDir + '/errors.json', JSON.stringify(errors, null, 1))
  await browser.close()
})()
