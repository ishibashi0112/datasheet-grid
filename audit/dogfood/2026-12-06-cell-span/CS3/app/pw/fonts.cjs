const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('')
  const info = await page.evaluate(() => {
    const cs = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { fs: s.fontSize, ff: s.fontFamily.slice(0, 60), lh: s.lineHeight } }
    return { root: cs('.ssg-root'), cell: cs('.ssg-body-cell'), header: cs('.ssg-header-cell'), body: cs('body'), sheets: [...document.styleSheets].map(s => { try { return [...s.cssRules].filter(r => r.constructor.name === 'CSSLayerBlockRule' || r.constructor.name==='CSSLayerStatementRule' || r.constructor.name==='CSSImportRule').map(r => r.cssText.slice(0, 80)) } catch { return 'x' } }) }
  })
  console.log(JSON.stringify(info, null, 1))
  await browser.close()
})()
