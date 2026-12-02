const { setup } = require('./lib.cjs')
;(async () => {
  const t = await setup({ label: 'mark-color' })
  const { page, key, go, clickSel, newRowCellSel, ev } = t
  await go('min', 'min')
  const read = () => ev(() => {
    const h = document.querySelector('.ssg-row-header-cell--new')
    const walk = (el) => [el, ...[...el.querySelectorAll('*')]].map((e) => ({ tag: e.tagName, cls: String(e.className).slice(0, 60), color: getComputedStyle(e).color, text: e.childNodes.length && [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('') }))
    return { html: h?.outerHTML.slice(0, 400), nodes: h ? walk(h) : null, accent: getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-accent') }
  })
  t.info = { empty: await read() }
  await clickSel(newRowCellSel('qty'))
  await page.keyboard.type('5'); await key('Tab')
  t.info.draft = await read()
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
