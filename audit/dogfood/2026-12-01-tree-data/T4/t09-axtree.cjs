const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('/')
  for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(300)
  const client = await page.context().newCDPSession(page)
  await client.send('Accessibility.enable')
  const { nodes } = await client.send('Accessibility.getFullAXTree')
  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value
  const props = (n) => Object.fromEntries((n.properties || []).map((p) => [p.name, p.value?.value]))
  const tg = nodes.find((n) => n.role?.value === 'treegrid')
  console.log('treegrid', tg.name?.value, JSON.stringify(props(tg)))
  const focused = nodes.find((n) => prop(n, 'focused'))
  console.log('focused', focused.role?.value, JSON.stringify(focused.name?.value), JSON.stringify(props(focused)))
  // 行の一覧(最初の 8)
  const rows = nodes.filter((n) => n.role?.value === 'row').slice(0, 10)
  for (const r of rows) {
    const kids = (r.childIds || []).map((id) => byId.get(id)).filter(Boolean)
    console.log('row', JSON.stringify(r.name?.value), JSON.stringify(props(r)), '| cells:', kids.map((c) => `${c.role?.value}:${JSON.stringify(c.name?.value)}`).join(', '))
  }
  // activedescendant のセル
  const ad = nodes.find((n) => n.backendDOMNodeId && false)
  const adId = focused && prop(focused, 'activedescendant')
  console.log('activedescendant', JSON.stringify(adId))
  const adNode = nodes.find((n) => n.nodeId === String(adId?.idref ?? adId)) 
  const cellNodes = nodes.filter((n) => (n.role?.value === 'gridcell') && prop(n, 'selected'))
  for (const c of cellNodes) {
    const kids = (c.childIds || []).map((id) => byId.get(id)).filter(Boolean)
    console.log('selected cell', JSON.stringify(c.name?.value), JSON.stringify(props(c)), kids.map((k) => `${k.role?.value}:${JSON.stringify(k.name?.value)}`).join(', '))
  }
  await browser.close()
})()
