// セルの読み上げの名前(Chrome のアクセシビリティツリー)
const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const client = await page.context().newCDPSession(page)
  await client.send('Accessibility.enable'); await client.send('DOM.enable')
  const nameOf = async (selector) => {
    const { root } = await client.send('DOM.getDocument', { depth: -1 })
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector })
    if (!nodeId) return null
    const { nodes } = await client.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    return nodes.map(n => ({ role: n.role?.value, name: n.name?.value, desc: n.description?.value }))[0]
  }
  await page.evaluate(() => {
    const g = window.__grid.current
    const mark = (id, col, tag) => { const r = g.getViewRowIndex(id), c = g.getColIndex(col) + 2; const cell = [...document.querySelectorAll(`[role=row][aria-rowindex="${r + 2}"] [role=gridcell]`)].find(x => x.getAttribute('aria-colindex') === String(c)); cell?.setAttribute('data-probe', tag) }
    mark('S0004', 'value', 'multi'); mark('S0009', 'value', 'multi2'); mark('S0007', 'value', 'datetime'); mark('S0008', 'value', 'checkbox'); mark('S0017', 'defaultValue', 'checkbox-ro')
  })
  for (const t of ['multi', 'multi2', 'datetime', 'checkbox', 'checkbox-ro']) console.log(t, JSON.stringify(await nameOf(`[data-probe=${t}]`)))
  // アクティブにしたときに読み上げに使われる aria-activedescendant の要素
  await selectCell(page, 'S0004', 'value')
  const id = await page.evaluate(() => document.querySelector('.ssg-shell').getAttribute('aria-activedescendant'))
  console.log('active cell', JSON.stringify(await nameOf(`[id="${id}"]`)))
  // ariaSnapshot
  console.log(await page.locator('[data-probe=multi2]').ariaSnapshot().catch(e => e.message))
  // エディタを開いたときの combobox / チップの ×
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('combobox', JSON.stringify(await nameOf('.ssg-cell-editor-input--multi')))
  const xs = await page.evaluate(() => [...document.querySelectorAll('.ssg-cell-editor button, .ssg-cell-editor [role=button]')].map(b => b.outerHTML.slice(0, 200)))
  console.log('chip x buttons', xs)
  await browser.close()
})()
