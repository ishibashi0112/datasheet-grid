const { open, frames, cellBox } = require('./lib.cjs')
const steps = process.argv[2]
;(async () => {
  const { browser, page, logs } = await open('depth=0&persist=0')
  await page.waitForTimeout(300)
  const diag = () => logs.filter((x) => x.includes('EFFECT_') && !x.includes('what it means') && !x.includes('repair') && !x.includes('deeper')).length
  if (steps === 'reveal') {
    for (const k of ['L000008', 'L000152', 'L003000', 'L000300']) { await page.evaluate((k) => window.grid.revealRow(k), k); await page.waitForTimeout(300); console.log('reveal', k, diag()) }
  } else if (steps === 'reveal-active') {
    const b = await cellBox(page, 'L000001', 'name'); await page.mouse.click(b.x + 50, b.y)
    for (const k of ['L000008', 'L000152', 'L003000', 'L000300']) { await page.evaluate((k) => { window.grid.revealRow(k); window.solidFlush(); window.grid.setActiveCell({ row: window.grid.getViewRowIndex(k), col: 1 }) }, k); await page.waitForTimeout(300); console.log('reveal+active', k, diag()) }
  } else if (steps === 'find1') {
    const b = await cellBox(page, 'L000001', 'name'); await page.mouse.click(b.x + 50, b.y)
    await page.keyboard.press('Control+f'); await page.keyboard.type('鉛'); await page.waitForTimeout(500); console.log('鉛', diag())
    await page.keyboard.press('Enter'); await page.waitForTimeout(500); console.log('enter', diag())
    await page.keyboard.press('Enter'); await page.waitForTimeout(500); console.log('enter', diag())
  } else if (steps === 'find-noactive') {
    await page.mouse.move(700, 500)
    await page.evaluate(() => window.grid.openFind()); await page.waitForTimeout(100)
    await page.keyboard.type('鉛'); await page.waitForTimeout(500); console.log('鉛', diag())
    await page.keyboard.type('フ'); await page.waitForTimeout(500); console.log('フ', diag())
  } else if (steps === 'find2') {
    const b = await cellBox(page, 'L000001', 'name'); await page.mouse.click(b.x + 50, b.y)
    await page.keyboard.press('Control+f'); await page.keyboard.type('鉛'); await page.waitForTimeout(500); console.log('鉛', diag())
    await page.keyboard.type('フ'); await page.waitForTimeout(500); console.log('フ', diag())
  } else if (steps === 'find2-api') {
    await page.evaluate(() => window.grid.openFind('鉛')); await page.waitForTimeout(500); console.log('鉛', diag())
    await page.evaluate(() => window.grid.openFind('鉛フ')); await page.waitForTimeout(500); console.log('鉛フ', diag())
  } else if (steps === 'find2-tree0') {
    await page.click('#tree-on'); await page.waitForTimeout(200)
    const b = await cellBox(page, 'L000001', 'name'); await page.mouse.click(b.x + 50, b.y)
    await page.keyboard.press('Control+f'); await page.keyboard.type('鉛'); await page.waitForTimeout(500); console.log('鉛', diag())
    await page.keyboard.type('フ'); await page.waitForTimeout(500); console.log('フ', diag())
  } else if (steps === 'find-api') {
    await page.evaluate(() => window.grid.openFind('ステンレス')); await page.waitForTimeout(500); console.log('open', diag())
    await page.evaluate(() => window.grid.findNext()); await page.waitForTimeout(500); console.log('next', diag())
    await page.evaluate(() => window.grid.findNext()); await page.waitForTimeout(500); console.log('next', diag())
  }
  console.log(logs.filter(l => l.includes('EFFECT_') && !l.includes('what it means') && !l.includes('repair') && !l.includes('deeper')).map(l => l.split('\n').slice(0, 2).join(' | ')).join('\n'))
  await browser.close()
})()
