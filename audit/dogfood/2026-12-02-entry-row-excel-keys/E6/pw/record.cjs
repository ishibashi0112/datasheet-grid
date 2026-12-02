// 同じ操作を 1.9.0 と候補で行い、状態・通知・DOM・クリップボード・スクショを記録する
// 使い方: node record.cjs <label> [baseUrl] [only=orders,tree,...]
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const label = process.argv[2] || 'run'
const base = process.argv[3] || 'http://localhost:5646/'
const only = (process.argv[4] || 'orders,tree,group,label,ssrm,keys').split(',')
const outDir = path.join(__dirname, '..', 'rec', label)
fs.mkdirSync(outDir, { recursive: true })

const result = { label, snaps: [], console: [] }

;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin })
  const page = await context.newPage()
  let current = ''
  page.on('console', (m) => {
    const text = m.text()
    if (/\[vite\]|React DevTools/.test(text)) return
    result.console.push(`${current} [${m.type()}] ${text}`)
  })
  page.on('pageerror', (e) => result.console.push(`${current} [pageerror] ${e.message}`))

  const wait = (ms) => page.waitForTimeout(ms)
  const typeJa = async (t) => {
    await page.keyboard.press('F2')
    await wait(80)
    await page.keyboard.type(t)
  }
  const key = async (k, n = 1) => {
    for (let i = 0; i < n; i += 1) await page.keyboard.press(k)
    await wait(120)
  }

  const scrollTo = async (gn, rowKey, colKey) => {
    await page.evaluate(
      ([gn, rk, ck]) => {
        const grid = window.__e6.grids[gn]
        const vi = grid.getViewRowIndex(rk)
        const ci = grid.getColIndex(ck)
        if (vi >= 0) grid.scrollToCell(vi, Math.max(ci, 0))
      },
      [gn, rowKey, colKey],
    )
    await wait(150)
  }
  const box = async (sel) => {
    const loc = page.locator(sel).first()
    await loc.waitFor({ state: 'attached', timeout: 3000 })
    return loc.boundingBox()
  }
  const cellSel = (rowKey, colKey) => `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`
  const clickCell = async (gn, rowKey, colKey, { shift = false, dbl = false } = {}) => {
    await scrollTo(gn, rowKey, colKey)
    const b = await box(cellSel(rowKey, colKey))
    if (shift) await page.keyboard.down('Shift')
    if (dbl) await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2)
    else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    if (shift) await page.keyboard.up('Shift')
    await wait(120)
  }
  const clickSel = async (sel) => {
    const b = await box(sel)
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await wait(150)
  }

  const snap = async (gn, name, { shot = false, clip = false } = {}) => {
    await wait(350)
    const s = await page.evaluate(
      async ([gn, clip]) => {
        const grid = window.__e6.grids[gn]
        const rowsFn = window.__e6.app[gn + 'Rows']
        const rows = rowsFn ? rowsFn() : null
        const log = window.__e6.log.splice(0).map((e) => ({ name: e.name, data: e.data }))
        const q = (sel) => [...document.querySelectorAll(sel)]
        const text = (sel) => q(sel).map((e) => e.innerText.replace(/\s+/g, ' ').trim())
        const visibleKeys = [...new Set(q('.ssg-body-row[data-pane="center"]').sort((a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex'))).map((r) => r.getAttribute('data-row-key') ?? `(${r.className})`))].slice(0, 40)
        const unsavedCells = q('.ssg-body-cell--unsaved').map((c) => `${c.closest('.ssg-body-row')?.getAttribute('data-row-key')}:${c.getAttribute('data-ssg-col-key')}`).sort()
        const unsavedRowHeaders = q('.ssg-row-header-cell--unsaved').map((c) => c.closest('.ssg-body-row')?.getAttribute('data-row-key')).sort()
        const rowClasses = {}
        for (const r of q('.ssg-body-row[data-pane="center"]')) {
          const cls = [...r.classList].filter((c) => c !== 'ssg-body-row').join(' ')
          const attrs = [...r.attributes].filter((a) => a.name.startsWith('data-ssg') || a.name.startsWith('aria-')).map((a) => `${a.name}=${a.value}`).join(' ')
          rowClasses[r.getAttribute('data-row-key') ?? r.getAttribute('aria-rowindex')] = `${cls} | ${attrs}`
        }
        let clipboard = null
        if (clip) clipboard = await navigator.clipboard.readText().catch((e) => `ERR ${e}`)
        return {
          rowsLen: rows ? rows.length : null,
          rows,
          changes: grid?.getChanges ? grid.getChanges() : null,
          active: grid?.getActiveCell ? grid.getActiveCell() : null,
          selection: grid?.getSelection ? grid.getSelection() : null,
          state: grid?.getState ? (({ sort, filters, closedTreeRows }) => ({ sort, filters, closedTreeRows }))(grid.getState()) : null,
          bottomBar: text('.ssg-bar--bottom'),
          topBar: text('.ssg-bar--top'),
          toolbar: text('.toolbar .status'),
          totalRow: text('.ssg-total-row[data-pane="center"], .ssg-total-row'),
          pinned: text('.ssg-pinned-rows'),
          findBar: text('.ssg-find-bar'),
          copyRange: q('.ssg-copy-range-overlay').length,
          detailCards: q('.ssg-detail-card').length,
          visibleKeys,
          unsavedCells,
          unsavedRowHeaders,
          rowClasses,
          activeEl: document.activeElement ? `${document.activeElement.tagName}.${document.activeElement.className}`.slice(0, 80) : null,
          editor: !!document.querySelector('.ssg-cell-editor, [role="group"][aria-label$="を編集"]'),
          log,
          clipboard,
        }
      },
      [gn, clip],
    )
    s.page = gn
    s.name = name
    result.snaps.push(s)
    if (shot) {
      await wait(400)
      await page.screenshot({ path: path.join(outDir, `${name}.png`) })
    }
    process.stdout.write(`${name} `)
  }

  const go = async (p) => {
    current = p
    await page.goto(base + '#' + p)
    await page.waitForFunction((gn) => !!window.__e6?.grids?.[gn], p)
    await wait(1000)
    await page.evaluate(() => window.__e6.log.splice(0))
  }

  // ================= 受注明細 =================
  if (only.includes('orders')) {
    await go('orders')
    await snap('orders', 'o01-initial', { shot: true })

    await clickCell('orders', 'o-1', 'qty')
    await page.keyboard.type('25')
    await key('Enter')
    await snap('orders', 'o02-edit-qty')
    await key('Control+z')
    await snap('orders', 'o03-undo')
    await key('Control+y')
    await snap('orders', 'o04-redo')

    // 「行を追加」 = 末尾の空の行の得意先を編集
    await clickSel('[data-testid="add"]')
    await wait(300)
    await key('ArrowDown')
    await key('Enter')
    await snap('orders', 'o05-blank-customer', { shot: true })
    const blankId = await page.evaluate(() => window.__e6.app.ordersRows()[300].id)
    await clickCell('orders', blankId, 'note')
    await typeJa('急ぎ')
    await key('Enter')
    await snap('orders', 'o06-blank-note', { shot: true })

    // 自前の Ctrl+D
    await clickCell('orders', 'o-2', 'status')
    await clickCell('orders', 'o-5', 'status', { shift: true })
    await key('Control+d')
    await snap('orders', 'o07-custom-ctrl-d')

    // コピー → 切り取り → 貼り付け
    await clickCell('orders', 'o-1', 'note')
    await key('Control+c')
    await clickCell('orders', 'o-8', 'note')
    await key('Control+x')
    await snap('orders', 'o08-ctrl-x', { shot: true, clip: true })
    await clickCell('orders', 'o-9', 'note')
    await key('Control+v')
    await snap('orders', 'o09-paste-after-cut', { clip: true })
    await key('Control+z')
    await snap('orders', 'o10-undo-paste')

    // フィルハンドル
    await clickCell('orders', 'o-10', 'dueDate')
    {
      const h = await box('.ssg-fill-handle')
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
      await page.mouse.down()
      for (let i = 1; i <= 8; i += 1) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + (72 * i) / 8)
      await page.mouse.up()
      await wait(300)
    }
    await snap('orders', 'o11-fill-handle')

    // 検索
    await clickCell('orders', 'o-1', 'product')
    await key('Control+f')
    await page.keyboard.type('LED')
    await key('Enter')
    await snap('orders', 'o12-find', { shot: true })
    await key('Escape')

    // 並べ替えの間に空の行へ打つ
    await page.evaluate(() => window.__e6.grids.orders.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }))
    await wait(300)
    await snap('orders', 'o13-sorted')
    await clickCell('orders', 'o-1', 'note')
    await key('Control+End')
    await typeJa('ソート中')
    await key('Enter')
    await snap('orders', 'o14-sorted-blank-typed', { shot: true })
    await page.evaluate(() => window.__e6.grids.orders.applyState({ sort: [] }))
    await snap('orders', 'o15-unsorted')

    // 行ドラッグ
    await scrollTo('orders', 'o-3', 'orderNo')
    await page.evaluate(() => window.__e6.grids.orders.scrollToTop())
    await wait(200)
    {
      const h = await box('.ssg-body-row[data-row-key="o-3"] .ssg-row-drag-handle')
      const t = await box('.ssg-body-row[data-row-key="o-6"][data-pane="left"]')
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
      await page.mouse.down()
      for (let i = 1; i <= 10; i += 1) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + ((t.y + t.height * 0.8 - (h.y + h.height / 2)) * i) / 10)
      await page.mouse.up()
      await wait(500)
    }
    await snap('orders', 'o16-row-drag')

    // 展開行のカードで備考を直す(applyRows)
    await clickSel('.ssg-body-row[data-row-key="o-1"] .ssg-detail-toggle')
    await wait(300)
    await clickSel('.ssg-detail-card textarea')
    await page.keyboard.press('End')
    await page.keyboard.type(' 追記')
    await clickCell('orders', 'o-2', 'product')
    await snap('orders', 'o17-detail-edit', { shot: true })
    await clickSel('.ssg-body-row[data-row-key="o-1"] .ssg-detail-toggle')

    // 行を選んで消す → 元に戻す → やり直す
    await clickSel('.ssg-body-row[data-row-key="o-2"] .ssg-row-checkbox')
    await clickSel('.ssg-body-row[data-row-key="o-4"] .ssg-row-checkbox')
    await snap('orders', 'o18-rows-checked')
    await clickSel('[data-testid="delete"]')
    await snap('orders', 'o19-deleted')
    await clickCell('orders', 'o-5', 'product')
    await key('Control+z')
    await snap('orders', 'o20-delete-undo')
    await key('Control+y')
    await snap('orders', 'o21-delete-redo')

    // 保存(成功)
    await clickSel('[data-testid="save"]')
    await wait(1300)
    await snap('orders', 'o22-saved', { shot: true })

    // 保存(失敗)
    await clickCell('orders', 'o-11', 'qty')
    await page.keyboard.type('7')
    await key('Enter')
    await clickSel('[data-testid="fail"]')
    await clickSel('[data-testid="save"]')
    await wait(1300)
    await snap('orders', 'o23-save-failed')
    await clickSel('[data-testid="fail"]')

    // 保存を待つ間に直す
    await clickCell('orders', 'o-12', 'note')
    await page.keyboard.type('A')
    await key('Enter')
    await clickSel('[data-testid="save"]')
    await clickCell('orders', 'o-12', 'note')
    await page.keyboard.type('B')
    await key('Enter')
    await wait(1300)
    await snap('orders', 'o24-save-during')

    // 打ちかけのまま読み取り専用へ
    await clickCell('orders', 'o-13', 'note')
    await page.keyboard.type('X')
    await clickSel('[data-testid="readonly"]')
    await snap('orders', 'o25-readonly-on', { shot: true })
    await clickSel('[data-testid="readonly"]')
    await snap('orders', 'o26-readonly-off')
  }

  // ================= 部署(ツリー) =================
  if (only.includes('tree')) {
    await go('tree')
    await snap('tree', 't01-initial', { shot: true })
    await clickCell('tree', 'sales', 'name')
    await key('Alt+Shift+ArrowUp')
    await snap('tree', 't02-collapse-key')
    await key('Alt+Shift+ArrowDown')
    await clickCell('tree', 'sales-1-1', 'budget')
    await page.keyboard.type('1234')
    await key('Enter')
    await snap('tree', 't03-edit-budget')
    await clickSel('.ssg-body-row[data-row-key="sales-1"] .ssg-tree-toggle')
    await snap('tree', 't04-closed-parent-unsaved', { shot: true })
    await clickCell('tree', 'dev-1', 'name')
    await clickSel('[data-testid="tree-add"]')
    await wait(300)
    await snap('tree', 't05-add-child')
    await page.keyboard.press('F2')
    await page.keyboard.press('Control+a')
    await page.keyboard.type('インフラ課')
    await key('Enter')
    await snap('tree', 't06-add-child-typed', { shot: true })
    await key('Control+z')
    await key('Control+z')
    await snap('tree', 't07-undo2')
    await clickCell('tree', 'admin-1-1', 'manager')
    await key('Control+x')
    await clickCell('tree', 'admin-1-2', 'manager')
    await key('Control+v')
    await snap('tree', 't08-cut-paste', { clip: true })
  }

  // ================= 売上(グループ) =================
  if (only.includes('group')) {
    await go('group')
    await snap('group', 'g01-initial', { shot: true })
    const firstLeaf = await page.evaluate(() => {
      const r = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key^="s-"]')
      return r?.getAttribute('data-row-key')
    })
    await clickCell('group', firstLeaf, 'amount')
    await page.keyboard.type('5000')
    await key('Enter')
    await snap('group', 'g02-edit-leaf')
    await page.evaluate(() => navigator.clipboard.writeText('a\t1\nb\t2'))
    await clickCell('group', firstLeaf, 'product')
    await key('Control+v')
    await snap('group', 'g03-paste')
    await key('Control+End')
    await snap('group', 'g04-ctrl-end')
  }

  // ================= 見積(ラベル行) =================
  if (only.includes('label')) {
    await go('label')
    await snap('label', 'l01-initial', { shot: true })
    await clickCell('label', 'q-1-12', 'qty')
    await key('ArrowDown')
    await snap('label', 'l02-skip-label')
    await page.keyboard.type('5')
    await key('Enter')
    await snap('label', 'l03-edit')
    await page.evaluate(() => navigator.clipboard.writeText('X1\tあ\nX2\tい\nX3\tう'))
    await clickCell('label', 'q-1-11', 'code')
    await key('Control+v')
    await snap('label', 'l04-paste-across-label')
    await key('Control+End')
    await page.evaluate(() => navigator.clipboard.writeText('Z1\tお\nZ2\tか'))
    await page.keyboard.press('Home')
    await key('Control+v')
    await snap('label', 'l05-paste-overflow', { shot: true })
  }

  // ================= 在庫(SSRM) =================
  if (only.includes('ssrm')) {
    await go('ssrm')
    await wait(800)
    await snap('ssrm', 's01-initial', { shot: true })
    await clickCell('ssrm', '1', 'qty')
    await page.keyboard.type('77')
    await key('Enter')
    await wait(800)
    await snap('ssrm', 's02-edit')
    await clickCell('ssrm', '2', 'name')
    await key('Control+x')
    await clickCell('ssrm', '3', 'name')
    await key('Control+v')
    await wait(800)
    await snap('ssrm', 's03-cut-paste', { clip: true, shot: true })
  }

  // ================= excelShortcuts を書いていない表のキー =================
  if (only.includes('keys')) {
    await go('orders')
    await clickCell('orders', 'o-20', 'product')
    await key('Shift+Space')
    await snap('orders', 'k01-shift-space')
    await key('Escape')
    await key('Escape')
    await clickCell('orders', 'o-20', 'product')
    await key('Control+Space')
    await snap('orders', 'k02-ctrl-space')
    await key('Escape')
    await key('Escape')
    await clickCell('orders', 'o-20', 'dueDate')
    await key('Control+;')
    await snap('orders', 'k03-ctrl-semicolon')
    await key('Escape')
    await clickCell('orders', 'o-20', 'note')
    await clickCell('orders', 'o-22', 'note', { shift: true })
    await page.keyboard.type('Q')
    await key('Control+Enter')
    await snap('orders', 'k04-ctrl-enter')
    await clickCell('orders', 'o-23', 'note')
    await page.evaluate(() => { window.__e6marker = 1 })
    await key('Control+r')
    await wait(1500)
    result.ctrlRReloaded = await page.evaluate(() => window.__e6marker !== 1)
    await page.waitForFunction(() => !!window.__e6?.grids?.orders)
    await wait(500)
    await snap('orders', 'k05-ctrl-r')
    await clickCell('orders', 'o-23', 'note')
    await key('Control+d')
    await snap('orders', 'k06-ctrl-d-single')
  }

  fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 1))
  console.log('\nconsole:', result.console.length)
  for (const c of result.console) console.log('  ', c.slice(0, 400))
  await browser.close()
})().catch(async (e) => {
  fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 1))
  console.error('FAILED', e)
  process.exit(1)
})
