const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const order = () => page.evaluate(() => window.__g6.cols().map((c) => c.key + (c.pinned ? '@' + c.pinned[0] : '') + (c.visible === false ? '(h)' : '')).join(' '))
  const openMenu = async (key) => { const h = await L.rectOf(page, L.headSel(key)); await page.mouse.move(h.cx, h.cy); await page.waitForTimeout(200); const mb = await L.rectOf(page, `.ssg-header-row .ssg-header-cell[data-ssg-col-key="${key}"] button[aria-haspopup]`); await page.mouse.click(mb.cx, mb.cy); await page.waitForTimeout(300) }
  const clickItem = async (text) => { const it = await page.evaluateHandle((t) => [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"]')].find((e) => e.textContent.includes(t)), text); const bb = await it.asElement().boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(300) }
  // (b) d4 を列メニューから左に固定
  await openMenu('d4'); await clickItem('列の固定'); await page.waitForTimeout(200)
  console.log('submenu', await page.evaluate(() => [...document.querySelectorAll('[role="menuitemradio"],[role="menuitem"]')].map((e) => e.textContent.trim()).join(' | ')))
  await clickItem('左')
  console.log('after pin d4 left', await order())
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((g) => g.key + ':' + g.colindex + '+' + g.colspan + '@' + g.x)))
  await shot('30-pin-d4', { clip: { x: 0, y: 40, width: 1400, height: 200 } })
  // 固定を外す
  await openMenu('d4'); await clickItem('列の固定'); await clickItem('固定しない')
  console.log('after unpin d4', await order())
  await shot('30-unpin-d4', { clip: { x: 0, y: 40, width: 1400, height: 200 } })
  // (c) 閉じた w2 の残った列 d2 をツールパネルで隠す
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false)); await page.waitForTimeout(300)
  await openMenu('d9'); await clickItem('列の表示'); await page.waitForTimeout(800)
  const tgl = async (label) => { const btn = await page.evaluateHandle((t) => [...document.querySelectorAll('.ssg-chooser-toggle')].find((b) => b.textContent.trim() === t), label); await btn.asElement().scrollIntoViewIfNeeded(); const bb = await btn.asElement().boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(400) }
  await shot('30-panel-closed-w2')
  await tgl('2(月)')
  console.log('after hiding d2 while w2 closed', (await L.visibleHeaders(page)).slice(0, 6).join(','), 'cols', (await order()).slice(0, 80))
  // グループごと隠す
  await tgl('第3週')
  console.log('after hiding group w3', (await L.visibleHeaders(page)).slice(0, 6).join(','), JSON.stringify((await L.groupInfo(page)).map((g) => g.key + (g.closed ? '(c)' : ''))))
  await shot('30-panel-hide-w3')
  await tgl('第3週')
  console.log('after showing group w3', (await L.visibleHeaders(page)).slice(0, 14).join(','))
  // パネルの検索
  const inp = await L.rectOf(page, '.ssg-chooser-search-input'); await page.mouse.click(inp.cx, inp.cy); await page.keyboard.type('第4'); await page.waitForTimeout(400)
  await shot('30-panel-search')
  console.log('search rows', await page.evaluate(() => [...document.querySelectorAll('.ssg-chooser-toggle')].map((b) => b.textContent.trim() + (b.getAttribute('aria-pressed'))).join(' ')))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
