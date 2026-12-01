const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('/')
  for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
  const client = await page.context().newCDPSession(page)
  await client.send('Accessibility.enable')
  const dump = async (label) => {
    const { nodes } = await client.send('Accessibility.getFullAXTree')
    const byId = new Map(nodes.map((n) => [n.nodeId, n]))
    const props = (n) => Object.fromEntries((n.properties || []).map((p) => [p.name, p.value?.value ?? p.value?.relatedNodes?.map((r) => r.backendDOMNodeId)]))
    const focused = nodes.filter((n) => props(n).focused && n.role?.value !== 'RootWebArea')
    for (const f of focused) {
      const p = props(f)
      let adDesc = ''
      if (p.activedescendant) {
        const be = p.activedescendant[0]
        const adNode = nodes.find((n) => n.backendDOMNodeId === be)
        if (adNode) {
          const parent = byId.get(adNode.parentId)
          adDesc = `→ ${adNode.role?.value} "${adNode.name?.value}" ${JSON.stringify(props(adNode))} / 親 ${parent?.role?.value} "${parent?.name?.value}" ${JSON.stringify(props(parent))}`
        }
      }
      console.log(label.padEnd(22), `${f.role?.value} "${f.name?.value}"`, adDesc)
    }
  }
  await dump('入った直後')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150)
  await dump('→')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150)
  await dump('→ 科目名')
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150)
  await dump('↓↓ 閉じた小区分')
  await page.keyboard.press('Alt+Shift+ArrowDown'); await page.waitForTimeout(250)
  await dump('Alt+Shift+↓')
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150)
  await dump('↓ 子')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150)
  await dump('→ 借方')
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150)
  await dump('↑ 親の借方(集計)')
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150)
  await dump('←← コード(左ペイン)')
  await browser.close()
})()
