const { open, frames, cellBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=0&persist=0')
  await page.waitForTimeout(300)
  if (process.env.THROTTLE) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) }) }
  let n = 0
  const mark = (l) => { const w = logs.filter((x) => x.includes('EFFECT_') || x.includes('STRICT') || x.includes('[error]')).length; console.log(l, 'diag', w); }
  const b = await cellBox(page, 'L000001', 'name')
  await page.mouse.click(b.x + 50, b.y); await frames(page, 2); mark('click')
  await page.keyboard.press('Control+f'); await frames(page, 2); mark('ctrl+f')
  for (const ch of '鉛フリーはんだ') { await page.keyboard.type(ch); await page.waitForTimeout(Number(process.env.W || 250)); mark('type ' + ch) }
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); mark('enter1')
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); mark('enter2')
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); mark('enter3')
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); mark('enter4')
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); mark('esc')
  await page.evaluate(() => window.grid.exportCsv({ treeIndent: true })); mark('export')
  console.log(logs.filter(l => l.includes('EFFECT_') && !l.includes('what it means')).map(l => l.split('\n').slice(0, 2).join(' | ')).join('\n'))
  await browser.close()
})()
