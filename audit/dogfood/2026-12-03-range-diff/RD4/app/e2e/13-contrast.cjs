const { open, shot } = require('./lib.cjs')
const contrastFn = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 } }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return ((l1 + 0.05) / (l2 + 0.05)).toFixed(2) }
  const bgOf = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; e = e.parentElement } return { r: 255, g: 255, b: 255 } }
  const out = {}
  const check = (name, el) => { if (!el) { out[name] = 'none'; return } const fg = parse(getComputedStyle(el).color); const bg = bgOf(el); out[name] = `${getComputedStyle(el).color} on ${JSON.stringify(bg)} = ${ratio(fg, bg)} (font ${getComputedStyle(el).fontSize} ${getComputedStyle(el).fontWeight})` }
  const root = document.querySelector('.app > .ssg-root')
  check('removed', root.querySelector('.ssg-body-row--removed .ssg-cell-value'))
  check('removedHeader', root.querySelector('.ssg-row-header-cell--removed span'))
  check('changed', root.querySelector('.ssg-body-cell--unsaved .ssg-cell-value'))
  check('addedCell', root.querySelector('.ssg-body-row--added .ssg-cell-value'))
  check('original', root.querySelector('.ssg-diff-original'))
  root.querySelectorAll('.ssg-range-decoration-label').forEach((l, i) => { const fg = parse(getComputedStyle(l).color); const bg = parse(getComputedStyle(l).backgroundColor); out['label' + i + ' ' + l.textContent] = `${getComputedStyle(l).color} on ${getComputedStyle(l).backgroundColor} = ${ratio(fg, bg)} (font ${getComputedStyle(l).fontSize})` })
  out.barCounts = [...root.querySelectorAll('.ssg-bar-diff-count')].map((e) => { const fg = parse(getComputedStyle(e).color); return `${e.textContent}: ${ratio(fg, bgOf(e))}` }).join(' | ')
  return out
}
;(async () => {
  for (const theme of ['light', 'dark']) {
    const { browser, page } = await open({ query: `?theme=${theme}` })
    await page.getByLabel('前の文も並べる').check()
    await page.getByLabel('変更のある条だけ').check()
    await page.waitForTimeout(600)
    console.log(theme, JSON.stringify(await page.evaluate(contrastFn), null, 1))
    await shot(page, `13-contrast-${theme}`)
    await browser.close()
  }
})()
