// 点検スクリプトの共通の部品
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const BASE = process.env.BASE || 'http://localhost:5634'
const SHOTS = path.join(__dirname, 'shots')
fs.mkdirSync(SHOTS, { recursive: true })

async function open(url = '/', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, ...opts.context })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  if (opts.clearStorage !== false) {
    await context.addInitScript(() => {
      if (!sessionStorage.getItem('__keep')) {
        localStorage.clear()
        sessionStorage.setItem('__keep', '1')
      }
    })
  }
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(BASE + url)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}

// 木の DOM を読み出す(中央のペインの行 = 木の列がある行)
async function readTree(page, scope = 'body') {
  return page.evaluate((scope) => {
    const root = scope === 'body' ? document : document.querySelector(scope)
    const grid = root.querySelector('[role="treegrid"], [role="grid"]')
    const rows = [...grid.querySelectorAll('[role="row"][data-row-key]')]
    const seen = new Map()
    for (const r of rows) {
      const key = r.getAttribute('data-row-key')
      const cell = r.querySelector('.ssg-tree-cell')
      const entry = seen.get(key) || { key }
      entry.level = r.getAttribute('aria-level') ?? entry.level
      entry.expanded = r.getAttribute('aria-expanded') ?? entry.expanded
      entry.setsize = r.getAttribute('aria-setsize') ?? entry.setsize
      entry.posinset = r.getAttribute('aria-posinset') ?? entry.posinset
      entry.rowindex = r.getAttribute('aria-rowindex') ?? entry.rowindex
      entry.dataLevel = r.getAttribute('data-ssg-tree-level') ?? entry.dataLevel
      entry.top = Math.round(r.getBoundingClientRect().top)
      if (cell) {
        const toggle = cell.querySelector('.ssg-tree-toggle')
        entry.toggle = toggle ? { expanded: toggle.getAttribute('aria-expanded'), label: toggle.getAttribute('aria-label') } : null
        entry.text = cell.textContent
        const cs = getComputedStyle(cell)
        entry.padLeft = cs.paddingLeft
      }
      seen.set(key, entry)
    }
    return [...seen.values()].sort((a, b) => a.top - b.top)
  }, scope)
}

async function active(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[aria-selected="true"].ssg-body-cell, .ssg-body-cell--active, [data-ssg-active]')
    const grid = document.querySelector('[role="treegrid"], [role="grid"]')
    const id = grid?.getAttribute('aria-activedescendant')
    const ad = id ? document.getElementById(id) : null
    const cell = ad || el
    if (!cell) return null
    const row = cell.closest('[role="row"]')
    return {
      rowKey: row?.getAttribute('data-row-key'),
      colindex: cell.getAttribute('aria-colindex'),
      text: cell.textContent,
      id: cell.id,
      viaActivedescendant: !!ad,
    }
  })
}

async function shot(page, name, opts = {}) {
  const file = path.join(SHOTS, name + '.png')
  await page.screenshot({ path: file, ...opts })
  return file
}

module.exports = { open, readTree, active, shot, BASE, SHOTS }

// 自分のデータから期待する木(見えている行の並び・深さ・きょうだい・集計)を求める
function expectTree(rows, closed, { filter } = {}) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const children = new Map()
  const roots = []
  for (const r of rows) {
    const p = r.parentId
    if (p == null || !byId.has(p)) roots.push(r)
    else {
      if (!children.has(p)) children.set(p, [])
      children.get(p).push(r)
    }
  }
  const closedSet = new Set(closed)
  const leafSum = (r, key) => {
    const kids = children.get(r.id)
    if (!kids) return typeof r[key] === 'number' ? r[key] : 0
    return kids.reduce((s, k) => s + leafSum(k, key), 0)
  }
  const out = []
  const walk = (list, depth) => {
    list.forEach((r, i) => {
      const kids = children.get(r.id) || []
      const e = { key: r.id, depth, posinset: i + 1, setsize: list.length, hasChildren: kids.length > 0, open: kids.length > 0 && !closedSet.has(r.id) }
      if (e.hasChildren) {
        e.debit = leafSum(r, 'debit')
        e.credit = leafSum(r, 'credit')
      } else {
        e.debit = r.debit
        e.credit = r.credit
      }
      e.balance = (e.hasChildren ? e.debit - e.credit : (r.debit ?? 0) - (r.credit ?? 0))
      e.name = r.name
      out.push(e)
      if (e.open) walk(kids, depth + 1)
    })
  }
  walk(roots, 0)
  return out
}

const fmt = (n) => (n == null ? '' : n.toLocaleString('en-US'))

// DOM と期待値を照らし合わせる。違いの配列を返す
async function checkTree(page, { label = '' } = {}) {
  const { rows, closed } = await page.evaluate(() => ({ rows: window.__rows, closed: window.__grid.getState().closedTreeRows ?? [] }))
  const exp = expectTree(rows, closed)
  const dom = await page.evaluate(() => {
    const grid = document.querySelector('.ssg-root [role="treegrid"]')
    const center = [...grid.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')]
    return center.map((r) => {
      const cell = r.querySelector('.ssg-tree-cell')
      const toggle = cell?.querySelector('.ssg-tree-toggle')
      const value = cell?.querySelector('.ssg-cell-value')
      const cellRect = cell?.getBoundingClientRect()
      const valueRect = value?.getBoundingClientRect()
      const txt = (k) => r.querySelector(`[data-ssg-col-key="${k}"]`)?.textContent ?? null
      const left = grid.querySelector(`.ssg-body-row[data-pane="left"][data-row-key="${r.getAttribute('data-row-key')}"]`)
      return {
        key: r.getAttribute('data-row-key'),
        top: r.getBoundingClientRect().top,
        level: r.getAttribute('aria-level'),
        dataLevel: r.getAttribute('data-ssg-tree-level'),
        expanded: r.getAttribute('aria-expanded'),
        posinset: r.getAttribute('aria-posinset'),
        setsize: r.getAttribute('aria-setsize'),
        leftLevel: left?.getAttribute('aria-level'),
        leftExpanded: left?.getAttribute('aria-expanded'),
        leftTop: left ? left.getBoundingClientRect().top : null,
        toggle: toggle ? toggle.getAttribute('aria-expanded') : null,
        toggleLabel: toggle?.getAttribute('aria-label') ?? null,
        valueOffset: cellRect && valueRect ? Math.round(valueRect.left - cellRect.left) : null,
        name: value?.textContent ?? null,
        debit: txt('debit'),
        credit: txt('credit'),
        balance: txt('balance'),
      }
    }).sort((a, b) => a.top - b.top)
  })
  const errors = []
  if (dom.length === 0) return { errors: ['行が無い'], exp, dom }
  const startIdx = exp.findIndex((e) => e.key === dom[0].key)
  if (startIdx < 0) errors.push(`先頭の行 ${dom[0].key} が期待の木に無い`)
  const offsets = new Map()
  dom.forEach((d, i) => {
    const e = exp[startIdx + i]
    if (!e) return errors.push(`${d.key}: 期待の木の範囲外`)
    if (e.key !== d.key) return errors.push(`並び: ${i} 番目は ${e.key} のはずが ${d.key}`)
    const want = {
      level: String(e.depth + 1),
      dataLevel: String(e.depth),
      expanded: e.hasChildren ? String(e.open) : null,
      posinset: String(e.posinset),
      setsize: String(e.setsize),
      toggle: e.hasChildren ? String(e.open) : null,
      toggleLabel: e.hasChildren ? `${e.name} を${e.open ? '閉じる' : '開く'}` : null,
      name: e.name,
      debit: fmt(e.debit),
      credit: fmt(e.credit),
      balance: fmt(e.balance),
    }
    for (const [k, v] of Object.entries(want)) if (d[k] !== v) errors.push(`${d.key} ${k}: 期待 ${v} / 実際 ${d[k]}`)
    if (d.leftLevel !== want.level || d.leftExpanded !== want.expanded) errors.push(`${d.key} 左ペインの aria: ${d.leftLevel}/${d.leftExpanded}`)
    if (d.leftTop !== null && Math.abs(d.leftTop - d.top) > 1) errors.push(`${d.key} 左と中央の行の高さ位置がずれる ${d.leftTop} / ${d.top}`)
    if (!offsets.has(e.depth)) offsets.set(e.depth, new Set())
    offsets.get(e.depth).add(d.valueOffset)
  })
  // 同じ深さの文字の始まりがそろっているか(子の無い行も)
  for (const [depth, set] of offsets) if (set.size > 1) errors.push(`深さ ${depth} の文字の始まりがそろっていない: ${[...set].join(',')}`)
  if (label) console.log(`[checkTree ${label}] 描いた行 ${dom.length} / 見える行 ${exp.length} / 違い ${errors.length}`)
  return { errors, exp, dom, offsets: Object.fromEntries([...offsets].map(([k, v]) => [k, [...v]])) }
}

module.exports.expectTree = expectTree
module.exports.checkTree = checkTree
module.exports.fmt = fmt

// アクティブセル(aria-activedescendant が指すセル)と、その行の読み上げの情報
async function focusInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    const shell = a?.closest?.('.ssg-shell') ?? document.querySelector('.ssg-shell')
    const id = shell?.getAttribute('aria-activedescendant')
    const cell = id ? document.getElementById(id) : null
    const row = cell?.closest('[role="row"]')
    return {
      focus: a ? `${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).split(' ')[0] : ''}` : null,
      rowKey: row?.getAttribute('data-row-key') ?? null,
      col: cell?.getAttribute('data-ssg-col-key') ?? null,
      text: cell?.textContent ?? null,
      level: row?.getAttribute('aria-level') ?? null,
      expanded: row?.getAttribute('aria-expanded') ?? null,
      pos: row ? `${row.getAttribute('aria-posinset')}/${row.getAttribute('aria-setsize')}` : null,
      rowindex: row?.getAttribute('aria-rowindex') ?? null,
      readonly: cell?.getAttribute('aria-readonly') ?? null,
      editing: !!document.querySelector('.ssg-cell-editor'),
    }
  })
}

// CDP でアクセシビリティツリーからアクティブセルの読み上げの情報を取る
async function axOfActive(page) {
  const client = await page.context().newCDPSession(page)
  await client.send('Accessibility.enable')
  const { nodes } = await client.send('Accessibility.getFullAXTree')
  await client.detach()
  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value
  const focused = nodes.find((n) => prop(n, 'focused'))
  const adId = focused ? prop(focused, 'activedescendant') : undefined
  return { focusedRole: focused?.role?.value, focusedName: focused?.name?.value, nodes, byId, prop }
}

module.exports.focusInfo = focusInfo
module.exports.axOfActive = axOfActive

// 並び(きょうだいの中での並べ替え)を検査: 見えている行の並びが木の DFS で、きょうだいが値の順か
async function checkSiblingOrder(page, colKey, dir) {
  const { rows, closed } = await page.evaluate(() => ({ rows: window.__rows, closed: window.__grid.getState().closedTreeRows ?? [] }))
  const dom = await page.evaluate(() => [...document.querySelectorAll('.ssg-root [role="treegrid"] .ssg-body-row[data-pane="center"][data-row-key]')]
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => r.getAttribute('data-row-key')))
  const byId = new Map(rows.map((r) => [r.id, r]))
  const kids = new Map()
  for (const r of rows) { const p = r.parentId; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(r) }
  const val = (r) => {
    const ch = kids.get(r.id)
    if (colKey === 'name') return r.name
    if (!ch) return colKey === 'balance' ? (r.debit ?? 0) - (r.credit ?? 0) : r[colKey]
    return ch.reduce((s, c) => s + (val(c) ?? 0), 0)
  }
  const errors = []
  // 同じ親の、隣り合うきょうだいの順を見る
  const seenPerParent = new Map()
  for (const key of dom) {
    const r = byId.get(key)
    const p = r.parentId
    const prev = seenPerParent.get(p)
    if (prev) {
      const a = val(prev), b = val(r)
      const cmp = typeof a === 'string' ? a.localeCompare(b, 'ja') : (a ?? -Infinity) - (b ?? -Infinity)
      if ((dir === 'asc' && cmp > 0) || (dir === 'desc' && cmp < 0)) errors.push(`${prev.id}(${a}) → ${r.id}(${b}) が ${dir} でない`)
    }
    seenPerParent.set(p, r)
  }
  return { errors, dom }
}
module.exports.checkSiblingOrder = checkSiblingOrder
