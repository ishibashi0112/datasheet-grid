const fs = require('fs')
const { open, checkMarks, clickCell, typeInCell } = require('./helpers.cjs')
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
;(async () => {
  const { browser, page, logs, context } = await open({ query: '?fail=0' })
  await typeInCell(page, 'INS-0002', 'pressure', '300')
  await typeInCell(page, 'INS-0003', 'temperature', '999') // 入力エラー + 未保存
  await typeInCell(page, 'INS-0001', 'equipment', '非常用発電機 EG-9') // メモ + 未保存
  // チェックボックスの未保存
  await clickCell(page, 'INS-0004', 'abnormal')
  await page.keyboard.press('Space')
  await page.waitForTimeout(200)
  console.log(JSON.stringify(await checkMarks(page)))
  await page.evaluate(axeSource)
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector('main'), { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + n.failureSummary?.slice(0, 200)) }))
  })
  console.log('axe violations', JSON.stringify(res, null, 1))
  // active descendant moving via keyboard
  await clickCell(page, 'INS-0002', 'vibration')
  await page.waitForTimeout(150)
  const cdp = await context.newCDPSession(page)
  const readActive = async () => {
    const info = await page.evaluate(() => {
      const shell = document.activeElement
      const id = shell?.getAttribute('aria-activedescendant')
      const cell = id ? document.getElementById(id) : null
      return { focused: shell?.className, id, cellKey: cell?.getAttribute('data-ssg-col-key'), rowKey: cell?.closest('.ssg-body-row')?.getAttribute('data-row-key'), desc: cell?.getAttribute('aria-description') }
    })
    // AX tree of the active descendant
    let ax = null
    if (info.id) {
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[id="${info.id}"]` })
      const r = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
      const n = r.nodes[0]
      ax = { role: n.role?.value, name: n.name?.value, desc: n.description?.value }
    }
    return { ...info, ax }
  }
  console.log('start', JSON.stringify(await readActive()))
  await page.keyboard.press('ArrowLeft') // pressure (unsaved)
  await page.waitForTimeout(150)
  console.log('left->pressure', JSON.stringify(await readActive()))
  await page.keyboard.press('ArrowDown') // INS-0003 pressure
  await page.keyboard.press('ArrowLeft') // INS-0003 temperature (error + unsaved)
  await page.waitForTimeout(150)
  console.log('INS-0003 temperature', JSON.stringify(await readActive()))
  // go to INS-0001 equipment (note + unsaved)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(150)
  console.log('INS-0001 equipment', JSON.stringify(await readActive()))
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(150)
  console.log('INS-0004 abnormal', JSON.stringify(await readActive()))
  // row header AX
  const rh = await page.evaluate(() => {
    const el = document.querySelector('main .ssg-body-row[data-row-key="INS-0002"] .ssg-row-header-cell')
    el.setAttribute('data-test-rh', '1')
    return el.outerHTML.slice(0, 400)
  })
  console.log(rh)
  {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-test-rh]' })
    const r = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    const n = r.nodes[0]
    console.log('rowheader AX', JSON.stringify({ role: n.role?.value, name: n.name?.value, desc: n.description?.value }))
  }
  // full row AX: what is announced for row INS-0002 (the row element)
  {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'main .ssg-body-row[data-row-key="INS-0002"]' })
    const r = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    const n = r.nodes[0]
    console.log('row AX', JSON.stringify({ role: n.role?.value, name: n.name?.value, desc: n.description?.value, props: n.properties?.map((p) => p.name + '=' + JSON.stringify(p.value.value)) }))
  }
  // unsaved mark element a11y
  console.log(await page.evaluate(() => document.querySelector('main .ssg-unsaved-mark')?.outerHTML))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
