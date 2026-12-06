const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'fail=0')
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const readClip = () => page.evaluate(async () => { const items = await navigator.clipboard.read(); const out = {}; for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text(); return out })
  // 店舗〜区分、S1〜S6
  await page.mouse.click(colX.store, await rowY('S1')); await page.keyboard.down('Shift'); await page.mouse.click(colX.kind, await rowY('S6')); await page.keyboard.up('Shift')
  console.log('sel', await page.evaluate(() => JSON.stringify(window.__app.grid().getSelection())))
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300)
  const c = await readClip()
  console.log('types', Object.keys(c))
  console.log('plain lines', (c['text/plain'] || '').split('\n').length, JSON.stringify((c['text/plain'] || '').split('\n').slice(0, 3)))
  const html = c['text/html'] || ''
  // 行と td の rowspan/colspan を取り出す
  const parsed = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); return [...d.querySelectorAll('tr')].slice(0, 12).map((tr) => [...tr.children].map((td) => `${td.textContent.trim()}${td.getAttribute('rowspan') ? ' rs=' + td.getAttribute('rowspan') : ''}${td.getAttribute('colspan') ? ' cs=' + td.getAttribute('colspan') : ''}`).join(' | ')) }, html)
  console.log('html rows:\n' + parsed.join('\n'))
  // 休業日の行を含む範囲 S38〜S40、時間帯〜連絡先
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S39'), { align: 'center' }) }); await page.waitForTimeout(300)
  await page.mouse.click(colX.slot, await rowY('S38')); await page.keyboard.down('Shift'); await page.mouse.click(colX.phone, await rowY('S40')); await page.keyboard.up('Shift')
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300)
  const c2 = await readClip()
  const p2 = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); return [...d.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => `${td.textContent.trim()}${td.getAttribute('rowspan') ? ' rs=' + td.getAttribute('rowspan') : ''}${td.getAttribute('colspan') ? ' cs=' + td.getAttribute('colspan') : ''}`).join(' | ')) }, c2['text/html'] || '')
  console.log('closed rows html:\n' + p2.join('\n'))
  console.log('closed rows plain:\n' + c2['text/plain'])
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
