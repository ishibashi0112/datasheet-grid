import { open, helpers } from './lib.mjs'
const log = (...a) => console.log(...a)
const active = (page) => page.evaluate(() => { const a = document.activeElement; return a?.getAttribute('aria-label') ?? (a?.type === 'checkbox' ? 'checkbox:' + a.parentElement?.textContent : null) ?? a?.textContent?.slice(0, 20) ?? a?.className })
{
  const { browser, page, consoleMsgs } = await open('http://localhost:5666/min.html?case=x&f=replace', { viewport: { width: 900, height: 600 } })
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="1"]')
  await h.wait(300)
  await h.clickCell(1, 'name')
  // 1) Ctrl+F → Ctrl+H → Ctrl+F
  await page.keyboard.press('Control+f'); await h.wait(200)
  let b = await h.findBar(); log('Ctrl+F: inputs', b.inputs.map((i) => i.label), 'toggle', b.buttons[0])
  await page.keyboard.press('Control+h'); await h.wait(200)
  b = await h.findBar(); log('then Ctrl+H (in input): inputs', b.inputs.map((i) => i.label), 'active', await active(page))
  await page.keyboard.press('Control+f'); await h.wait(200)
  b = await h.findBar(); log('then Ctrl+F (in input): inputs', b.inputs.map((i) => i.label), 'active', await active(page))
  await page.keyboard.press('Control+h'); await h.wait(200)
  // 2) タブ順
  await page.keyboard.type('東京'); await h.wait(400)
  const order = []
  for (let i = 0; i < 10; i++) { await page.keyboard.press('Tab'); await h.wait(60); order.push(await active(page)) }
  log('tab order from query:', order.join(' → '))
  // 3) 各所で Esc
  for (const target of ['置換後の文字', '置換', 'checkbox']) {
    if (!(await h.findBar())) { await h.clickCell(1, 'name'); await page.keyboard.press('Control+h'); await h.wait(200) }
    if (target === 'checkbox') await page.locator('.ssg-find-bar input[type=checkbox]').focus()
    else if (target === '置換') await page.locator('.ssg-find-bar button', { hasText: /^置換$/ }).focus()
    else await page.locator(`.ssg-find-bar input[aria-label="${target}"]`).focus()
    await page.keyboard.press('Escape'); await h.wait(200)
    log('Esc on', target, '→ bar', !!(await h.findBar()), 'active', await active(page))
  }
  // 4) 編集中の Ctrl+H
  await h.clickCell(2, 'note')
  await page.keyboard.press('F2'); await h.wait(150)
  await page.keyboard.press('End')
  await page.keyboard.press('Control+h'); await h.wait(250)
  const editorVal = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value)
  log('Ctrl+H in editor → bar', !!(await h.findBar()), 'editor value', editorVal)
  await page.keyboard.press('Escape'); await h.wait(150)
  // 5) 1 つのセルの中の当たりをすべて・大文字小文字
  log('console', consoleMsgs)
  await browser.close()
}
