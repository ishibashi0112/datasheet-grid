const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5635'
async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: opts.width || 1400, height: opts.height || 900 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  if (opts.clearStorage !== false) {
    await page.goto(BASE + '/?' + 'noop=1')
    await page.evaluate(() => localStorage.clear())
  }
  const t0 = Date.now()
  await page.goto(BASE + '/?' + query)
  await page.waitForSelector('.ssg-body-row[data-row-key]', { timeout: 60000 })
  const loadMs = Date.now() - t0
  return { browser, context, page, logs, loadMs }
}
// 見えている行の木の情報(center ペインの行から)
async function treeDom(page) {
  return page.evaluate(() => {
    const out = []
    const rows = document.querySelectorAll('[role="row"][data-row-key]')
    const seen = new Map()
    for (const r of rows) {
      const key = r.getAttribute('data-row-key')
      const cell = r.querySelector('.ssg-tree-cell')
      const rec = seen.get(key) || { key }
      for (const a of ['aria-level', 'aria-expanded', 'aria-posinset', 'aria-setsize', 'aria-rowindex', 'data-ssg-tree-level', 'data-pane']) {
        const v = r.getAttribute(a)
        if (v !== null) rec[a] = v
      }
      rec.cls = (rec.cls || '') + ' ' + r.className
      if (cell) {
        const t = cell.querySelector('.ssg-tree-toggle')
        const cs = getComputedStyle(cell)
        rec.treeText = cell.textContent
        rec.pad = cs.paddingLeft
        rec.toggle = t ? t.getAttribute('aria-expanded') : null
        rec.toggleLabel = t ? t.getAttribute('aria-label') : null
        const content = cell.querySelector('.bom-name')
        rec.contentLeft = content ? Math.round(content.getBoundingClientRect().left - cell.getBoundingClientRect().left) : null
      }
      rec.top = Math.round(r.getBoundingClientRect().top)
      seen.set(key, rec)
    }
    return [...seen.values()].sort((a, b) => a.top - b.top)
  })
}
module.exports = { open, treeDom, BASE }

// ページの中で、今の行と閉じた行から期待する木(絞り込み・並べ替えなし)を作り、描いている行と比べる
async function checkTree(page, label = '', opts = {}) {
  const res = await page.evaluate((opts) => {
    const rows = window.bomRows()
    const st = window.grid.getState()
    const closed = new Set(st.closedTreeRows || [])
    const byId = new Map(rows.map((r) => [r.id, r]))
    const children = new Map()
    const roots = []
    for (const r of rows) {
      if (r.parentId != null && byId.has(r.parentId)) {
        if (!children.has(r.parentId)) children.set(r.parentId, [])
        children.get(r.parentId).push(r)
      } else roots.push(r)
    }
    const amt = (r) => (r.unitPrice == null || r.qty == null ? null : Math.round(r.qty * r.unitPrice))
    const aggCache = new Map()
    const agg = (r) => {
      if (aggCache.has(r.id)) return aggCache.get(r.id)
      const ch = children.get(r.id)
      let v
      if (!ch) v = amt(r)
      else {
        v = 0
        let any = false
        for (const c of ch) {
          const a = agg(c)
          if (a != null) { v += a; any = true }
        }
        if (!any) v = null
      }
      aggCache.set(r.id, v)
      return v
    }
    const expected = []
    const walk = (list, level) => {
      list.forEach((r, i) => {
        const ch = children.get(r.id)
        expected.push({ key: r.id, level, pos: i + 1, size: list.length, hasChildren: !!ch, open: !!ch && !closed.has(r.id), amount: agg(r) })
        if (ch && !closed.has(r.id)) walk(ch, level + 1)
      })
    }
    walk(roots, 0)
    let totalLeaves = 0
    for (const r of rows) if (!children.has(r.id)) totalLeaves += amt(r) ?? 0

    const errors = []
    const centerRows = document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')
    const leftRows = document.querySelectorAll('[role="row"][data-pane="left"][data-row-key]')
    const leftByIndex = new Map([...leftRows].map((e) => [e.getAttribute('data-row-index'), e]))
    const num = (t) => (t == null || t.trim() === '' ? null : Number(t.replace(/[^0-9.-]/g, '')))
    let checked = 0
    let minI = Infinity, maxI = -1
    for (const e of centerRows) {
      const i = Number(e.getAttribute('data-row-index'))
      const exp = expected[i]
      const key = e.getAttribute('data-row-key')
      if (!exp) { errors.push(`index ${i} key ${key}: 期待に無い行`); continue }
      checked++
      minI = Math.min(minI, i); maxI = Math.max(maxI, i)
      const p = (m) => errors.push(`index ${i} key ${key}: ${m}`)
      if (key !== exp.key) p(`キーが違う 期待 ${exp.key}`)
      if (e.getAttribute('aria-level') !== String(exp.level + 1)) p(`aria-level ${e.getAttribute('aria-level')} 期待 ${exp.level + 1}`)
      if (e.getAttribute('data-ssg-tree-level') !== String(exp.level)) p(`data-ssg-tree-level ${e.getAttribute('data-ssg-tree-level')} 期待 ${exp.level}`)
      if (e.getAttribute('aria-posinset') !== String(exp.pos)) p(`posinset ${e.getAttribute('aria-posinset')} 期待 ${exp.pos}`)
      if (e.getAttribute('aria-setsize') !== String(exp.size)) p(`setsize ${e.getAttribute('aria-setsize')} 期待 ${exp.size}`)
      const ae = e.getAttribute('aria-expanded')
      const expAe = exp.hasChildren ? String(exp.open) : null
      if (ae !== expAe) p(`aria-expanded ${ae} 期待 ${expAe}`)
      const cell = e.querySelector('.ssg-tree-cell')
      if (!cell) p('木のセルが無い')
      else {
        const t = cell.querySelector('.ssg-tree-toggle')
        const te = t ? t.getAttribute('aria-expanded') : null
        if (te !== expAe) p(`印 ${te} 期待 ${expAe}`)
        if (t) { const r = byId.get(key); const lab = `${r.name} を${exp.open ? '閉じる' : '開く'}`; if (t.getAttribute('aria-label') !== lab) p(`印の名前 ${t.getAttribute('aria-label')} 期待 ${lab}`) }
        const bn = cell.querySelector('.bom-name'); if (bn) { const fw = getComputedStyle(bn).fontWeight; if ((fw === '600') !== exp.hasChildren) p(`太字 ${fw} 期待 ${exp.hasChildren ? 600 : 400}`) }
        const content = cell.querySelector('.bom-name')
        if (content) {
          const left = Math.round(content.getBoundingClientRect().left - cell.getBoundingClientRect().left)
          const expLeft = (opts.base ?? 30) + (opts.indent ?? 16) * exp.level
          if (Math.abs(left - expLeft) > 1) p(`字下げ ${left} 期待 ${expLeft}`)
          const r = byId.get(key)
          if (r && content.textContent !== r.name) p(`品名 ${content.textContent} 期待 ${r.name}`)
        }
      }
      const amountCell = e.querySelector('[data-ssg-col-key="amount"]')
      const av = num(amountCell?.textContent)
      if (av !== exp.amount) p(`金額 ${amountCell?.textContent} 期待 ${exp.amount}`)
      const le = leftByIndex.get(String(i))
      if (le && le.getAttribute('data-row-key') !== key) p(`左ペインのキー ${le.getAttribute('data-row-key')}`)
      if (le && (le.getAttribute('aria-expanded') !== ae || le.getAttribute('aria-level') !== e.getAttribute('aria-level'))) p(`左ペインの aria ${le.getAttribute('aria-expanded')}/${le.getAttribute('aria-level')}`)
      if (le) {
        const code = le.querySelector('[data-ssg-col-key="code"]')?.textContent
        const r = byId.get(key)
        if (r && code !== r.code) p(`品番 ${code} 期待 ${r.code}`)
      }
    }
    const totalCell = document.querySelector('.ssg-total-row [data-ssg-col-key="amount"]')
    const totalShown = num(totalCell?.textContent)
    if (totalCell && totalShown !== totalLeaves) errors.push(`合計行 ${totalCell.textContent} 期待 ${totalLeaves}`)
    const status = document.querySelector('.ssg-root')?.textContent.match(/行 (\d+) \/ (\d+)/)
    return { range: `${minI}-${maxI}`, visibleExpected: expected.length, checked, errors: errors.slice(0, 20), errorCount: errors.length, totalShown, totalLeaves, rowsLen: rows.length, closed: closed.size, status: status && status[0] }
  }, opts)
  const ok = res.errorCount === 0 && res.checked > 0
  console.log(`[check ${label}] ${ok ? 'OK' : 'NG'} 照合 ${res.checked} 行 [${res.range}] / 見える ${res.visibleExpected} / 閉 ${res.closed} / 合計 ${res.totalShown} (${res.totalLeaves}) ${res.status}` + (res.errorCount ? '\n  ' + res.errors.join('\n  ') : ''))
  return { ok, ...res }
}
module.exports.checkTree = checkTree
async function frames(page, n = 2) {
  await page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
}
module.exports.frames = frames
async function clickToggle(page, key) {
  const box = await page.evaluate((key) => {
    const t = document.querySelector(`[role="row"][data-pane="center"][data-row-key="${key}"] .ssg-tree-toggle`)
    if (!t) return null
    const b = t.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, key)
  if (!box) throw new Error('toggle not found ' + key)
  await page.mouse.click(box.x, box.y)
}
async function visibleKeys(page) {
  return page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).filter(e => { const b = e.getBoundingClientRect(); const hb = document.querySelector('[role="columnheader"]').getBoundingClientRect().bottom; const tr = document.querySelector('.ssg-total-row'); const fb = tr ? tr.getBoundingClientRect().top : 9999; return b.top >= hb - 1 && b.bottom <= fb + 1 }).map(e => ({ key: e.getAttribute('data-row-key'), i: Number(e.getAttribute('data-row-index')), exp: e.getAttribute('aria-expanded'), lvl: e.getAttribute('aria-level') })))
}
async function cellBox(page, key, col) {
  return page.evaluate(({ key, col }) => {
    const c = document.querySelector(`[role="row"][data-row-key="${key}"] [data-ssg-col-key="${col}"]`)
    if (!c) return null
    const b = c.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height, left: b.x, top: b.y }
  }, { key, col })
}
module.exports.clickToggle = clickToggle
module.exports.visibleKeys = visibleKeys
module.exports.cellBox = cellBox

// 絞り込み(match の関数の文字列)と並べ替え(sort = { key, dir })込みの期待値と比べる。
// 絞り込みの間は閉じた行を DOM の aria-expanded から読む(控えの開閉は getState に出ないため)
async function checkTreeFS(page, label, { match = null, sort = null } = {}) {
  const res = await page.evaluate(({ match, sort }) => {
    const matchFn = match ? new Function('r', 'return (' + match + ')(r)') : null
    const rows = window.bomRows()
    const st = window.grid.getState()
    const closedState = new Set(st.closedTreeRows || [])
    const byId = new Map(rows.map((r) => [r.id, r]))
    const children = new Map(); const roots = []
    for (const r of rows) { if (r.parentId != null && byId.has(r.parentId)) { if (!children.has(r.parentId)) children.set(r.parentId, []); children.get(r.parentId).push(r) } else roots.push(r) }
    const amt = (r) => (r.unitPrice == null || r.qty == null ? null : Math.round(r.qty * r.unitPrice))
    // 見せる行: 当たった行とその親
    const shown = new Set(); const matched = new Set()
    for (const r of rows) {
      if (!matchFn || matchFn(r)) { matched.add(r.id); let p = r; while (p && !shown.has(p.id)) { shown.add(p.id); p = p.parentId != null ? byId.get(p.parentId) : null } }
    }
    const visKids = (id) => (children.get(id) || []).filter((c) => shown.has(c.id))
    const aggCache = new Map()
    const agg = (r) => {
      if (aggCache.has(r.id)) return aggCache.get(r.id)
      const ch = visKids(r.id); let v
      if (ch.length === 0) v = amt(r)
      else { v = null; for (const c of ch) { const a = agg(c); if (a != null) v = (v ?? 0) + a } }
      aggCache.set(r.id, v); return v
    }
    // 開閉: 絞り込みが無ければ state、あれば DOM の aria-expanded(見えている行のぶん)を使う
    const domExp = new Map([...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].map((e) => [e.getAttribute('data-row-key'), e.getAttribute('aria-expanded')]))
    const isOpen = (id) => (matchFn ? (domExp.has(id) ? domExp.get(id) === 'true' : !closedState.has(id) || true) : !closedState.has(id))
    const sortVal = (r) => (sort.key === 'amount' ? agg(r) : sort.key === 'qty' ? r.qty : r[sort.key])
    const order = (list) => {
      if (!sort) return list
      const idx = new Map(list.map((r, i) => [r.id, i]))
      return [...list].sort((a, b) => {
        const va = sortVal(a), vb = sortVal(b)
        if (va == null && vb == null) return idx.get(a.id) - idx.get(b.id)
        if (va == null) return 1
        if (vb == null) return -1
        const c = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'ja')
        return (sort.dir === 'desc' ? -c : c) || idx.get(a.id) - idx.get(b.id)
      })
    }
    const expected = []
    const walk = (list, level) => {
      const vis = order(list.filter((r) => shown.has(r.id)))
      vis.forEach((r, i) => {
        const ch = visKids(r.id)
        const open = ch.length > 0 && isOpen(r.id)
        expected.push({ key: r.id, level, pos: i + 1, size: vis.length, hasChildren: ch.length > 0, open, amount: agg(r), matched: matched.has(r.id) })
        if (open) walk(children.get(r.id), level + 1)
      })
    }
    walk(roots, 0)
    let total = 0
    for (const r of rows) if (!children.has(r.id) && matched.has(r.id)) total += amt(r) ?? 0
    const errors = []
    const num = (t) => (t == null || t.trim() === '' ? null : Number(t.replace(/[^0-9.-]/g, '')))
    let checked = 0, minI = Infinity, maxI = -1
    for (const e of document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')) {
      const i = Number(e.getAttribute('data-row-index')); const exp = expected[i]; const key = e.getAttribute('data-row-key')
      const p = (m) => errors.push(`index ${i} key ${key}: ${m}`)
      if (!exp) { p('期待に無い行'); continue }
      checked++; minI = Math.min(minI, i); maxI = Math.max(maxI, i)
      if (key !== exp.key) { p(`キーが違う 期待 ${exp.key}`); continue }
      if (e.getAttribute('aria-level') !== String(exp.level + 1)) p(`aria-level ${e.getAttribute('aria-level')} 期待 ${exp.level + 1}`)
      if (e.getAttribute('aria-posinset') !== String(exp.pos)) p(`posinset ${e.getAttribute('aria-posinset')} 期待 ${exp.pos}`)
      if (e.getAttribute('aria-setsize') !== String(exp.size)) p(`setsize ${e.getAttribute('aria-setsize')} 期待 ${exp.size}`)
      const ae = e.getAttribute('aria-expanded'); const expAe = exp.hasChildren ? String(exp.open) : null
      if (ae !== expAe) p(`aria-expanded ${ae} 期待 ${expAe}`)
      const un = e.classList.contains('ssg-body-row--tree-unmatched')
      if (un !== !exp.matched) p(`unmatched ${un} 期待 ${!exp.matched}`)
      const av = num(e.querySelector('[data-ssg-col-key="amount"]')?.textContent)
      if (av !== exp.amount) p(`金額 ${av} 期待 ${exp.amount}`)
    }
    const totalCell = document.querySelector('.ssg-total-row [data-ssg-col-key="amount"]')
    const totalShown = num(totalCell?.textContent)
    if (totalShown !== total) errors.push(`合計行 ${totalShown} 期待 ${total}`)
    const status = document.querySelector('.ssg-root')?.textContent.match(/行 (\d+) \/ (\d+)/)
    if (matchFn && status && Number(status[1]) !== matched.size) errors.push(`件数 ${status[0]} 期待 ${matched.size}`)
    return { range: `${minI}-${maxI}`, checked, visible: expected.length, matched: matched.size, errors: errors.slice(0, 15), errorCount: errors.length, totalShown, total, status: status && status[0] }
  }, { match, sort })
  const ok = res.errorCount === 0 && res.checked > 0
  console.log(`[checkFS ${label}] ${ok ? 'OK' : 'NG'} 照合 ${res.checked} [${res.range}] / 見える ${res.visible} / 当たり ${res.matched} / 合計 ${res.totalShown} (${res.total}) ${res.status}` + (res.errorCount ? '\n  ' + res.errors.join('\n  ') : ''))
  return { ok, ...res }
}
module.exports.checkTreeFS = checkTreeFS
