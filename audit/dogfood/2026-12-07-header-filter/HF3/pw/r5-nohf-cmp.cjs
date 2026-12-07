// 欄なしの表(?nohf)で 1.16.0(base)と候補(cand)が同じに動くか: 画面・DOM・キー・通知
const { chromium } = require('playwright')
const fs = require('fs')
const which = process.argv[2]
const BASE = `http://127.0.0.1:5783/${which}`
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`) })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(`${BASE}/?nohf`)
  await page.waitForFunction(() => document.querySelector('.ssg-root') && !document.querySelector('.ssg-root--loading') && document.querySelectorAll('.ssg-body-row').length > 3, null, { timeout: 60000 })
  await page.waitForTimeout(800)
  const out = {}
  const norm = (h) => h.replace(/ssg-[a-z0-9-]*?-\d+/g, 'ID').replace(/id="[^"]*"/g, 'id=""').replace(/aria-activedescendant="[^"]*"/g, '').replace(/aria-describedby="[^"]*"/g, '').replace(/aria-controls="[^"]*"/g, '').replace(/aria-labelledby="[^"]*"/g, '')
  const snap = async (name) => {
    await page.mouse.move(1390, 890)
    await page.waitForTimeout(400)
    await page.screenshot({ path: `../shots/cmp-${which}-${name}.png` })
    out[name] = {
      dom: norm(await page.evaluate(() => document.querySelector('.ssg-root').outerHTML)),
      focus: await page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${a.className} ${a.getAttribute('aria-label') ?? ''}` }),
      filters: await page.evaluate(() => JSON.stringify(window.__app.grid().getState())),
      log: await page.evaluate(() => window.__app.filterLog.length),
    }
  }
  await snap('initial')
  // 1 行目から ↑ / 列見出し
  await page.locator('.ssg-body-cell[data-ssg-col-key=amount]').first().click()
  await page.keyboard.press('ArrowUp')
  await snap('up-from-first')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Alt+ArrowDown')
  await page.waitForTimeout(500)
  await snap('altdown')
  await page.keyboard.press('Escape')
  // 列のメニューからフィルター画面(金額)
  const hdr = page.locator('.ssg-header-row .ssg-header-cell').filter({ hasText: '金額' })
  await hdr.hover()
  await hdr.locator('button').first().click()
  await page.waitForTimeout(300)
  await page.locator('[role=menuitem]').filter({ hasText: 'フィルター' }).first().click()
  await page.waitForTimeout(700)
  await snap('popover-amount')
  await page.keyboard.type('>=500000')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(800)
  await snap('after-filter')
  // 並べ替え
  await page.locator('.ssg-header-row .ssg-header-cell').filter({ hasText: '日付' }).click()
  await page.waitForTimeout(600)
  await snap('sorted')
  // Tab でグリッドの外へ / 戻る
  await page.locator('.ssg-body-cell[data-ssg-col-key=status]').first().click()
  await page.keyboard.press('Tab')
  await snap('tab-out')
  await page.keyboard.press('Shift+Tab')
  await snap('shift-tab-back')
  // 縦に流す
  await page.mouse.move(600, 500)
  await page.mouse.wheel(0, 4000)
  await page.waitForTimeout(600)
  await snap('vscroll')
  // ツールパネル
  await page.locator('.ssg-bar-chip', { hasText: '絞り込み' }).first().click()
  await page.waitForTimeout(700)
  await snap('toolpanel')
  fs.writeFileSync(`../cmp-${which}.json`, JSON.stringify({ out, logs }, null, 1))
  console.log(which, 'done; logs:', logs.length ? logs.join('\n') : '(なし)')
  await browser.close()
})()
