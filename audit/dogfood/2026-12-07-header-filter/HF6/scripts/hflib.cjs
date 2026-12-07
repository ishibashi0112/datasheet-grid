// 欄の点検の共通の部品
const checker = require('./checker.cjs')
const fieldSel = (key) => `.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`
async function state(page) {
  return page.evaluate(() => {
    const g = window.__grid
    const fs = g.getState().filters
    const fields = {}
    document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]').forEach((c) => {
      const k = c.getAttribute('data-ssg-header-filter-key')
      const input = c.querySelector('input')
      const btn = c.querySelector('.ssg-header-filter-summary')
      fields[k] = input
        ? `in:${input.value}${input.getAttribute('aria-invalid') === 'true' ? '!INVALID' : ''}${c.hasAttribute('data-ssg-filter-active') ? '*' : ''}`
        : btn
          ? `btn:${btn.textContent}${c.hasAttribute('data-ssg-filter-active') ? '*' : ''}`
          : ''
    })
    const a = document.activeElement
    const focus = a?.classList.contains('ssg-header-filter-input')
      ? 'field:' + a.closest('[data-ssg-header-filter-key]')?.getAttribute('data-ssg-header-filter-key')
      : `${a?.tagName}.${(a?.className ?? '').toString().split(' ')[0]}${a?.getAttribute('aria-label') ? '[' + a.getAttribute('aria-label') + ']' : ''}`
    const logs = window.__log.filter((e) => e.type === 'filters')
    return {
      filters: fs,
      shown: g.getRowCounts().shown,
      fields,
      focus,
      active: window.__log.filter((e) => e.type === 'active').at(-1)?.value ?? null,
      filterNotifs: logs.length,
      lastNotif: logs.at(-1)?.value ?? null,
      page: g.getPageInfo ? g.getPageInfo() : null,
    }
  })
}
function verify(label, s, opts = {}) {
  const exp = checker.expectedCount(opts.count ?? 2000, opts.seed, s.filters)
  const notifSame = s.lastNotif === null || JSON.stringify(s.lastNotif) === JSON.stringify(s.filters)
  const ok = (opts.skipCount || exp === s.shown) && notifSame
  console.log(`${ok ? 'OK ' : 'NG '} ${label} shown=${s.shown} expected=${exp} notifs=${s.filterNotifs} notifSame=${notifSame} focus=${s.focus} active=${JSON.stringify(s.active)}`)
  console.log(`     filters=${JSON.stringify(s.filters.columnFilters)}${s.filters.globalText ? ' global=' + s.filters.globalText : ''}`)
  console.log(`     fields=${JSON.stringify(s.fields)}`)
  return ok
}
module.exports = { fieldSel, state, verify, checker }
