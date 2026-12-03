// コピー(text/plain と text/html)を読んで保存する。React 版と Solid 版で同じ操作をして比べる。
const fs = require('fs')
const { open, shot } = require('./lib.cjs')
const tag = process.argv[2] || 'solid'
const base = process.argv[3] || 'http://localhost:5665'
const OUT = __dirname + '/../../clip/' + tag
fs.mkdirSync(OUT, { recursive: true })
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=signal`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const readClip = async (name) => {
    await page.waitForTimeout(250)
    const r = await app(async () => {
      const items = await navigator.clipboard.read()
      const out = {}
      for (const item of items) for (const type of item.types) out[type] = await (await item.getType(type)).text()
      return out
    })
    fs.writeFileSync(`${OUT}/${name}.txt`, r['text/plain'] ?? '')
    if (r['text/html'] !== undefined) fs.writeFileSync(`${OUT}/${name}.html`, r['text/html'])
    else if (fs.existsSync(`${OUT}/${name}.html`)) fs.unlinkSync(`${OUT}/${name}.html`)
    console.log(`[${name}] types=${Object.keys(r)} text=${JSON.stringify((r['text/plain'] ?? '').slice(0, 160))} html=${r['text/html'] ? r['text/html'].length + '文字' : 'なし'}`)
    return r
  }
  const clearClip = () => app(() => navigator.clipboard.writeText('(空)'))
  // 1) 範囲 貸出番号〜メモ × 行 1〜6
  await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]')
  await page.click('[data-row-key="6"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('range-all-cols')
  // 2) 列のグループの境目をまたぐ 備品番号〜部署
  await page.click('[data-row-key="2"] [data-ssg-col-key="assetNo"]')
  await page.click('[data-row-key="4"] [data-ssg-col-key="dept"]', { modifiers: ['Shift'] })
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('range-cross-group')
  // 3) 1 セル
  await page.click('[data-row-key="3"] [data-ssg-col-key="status"]')
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('one-cell')
  // 4) グループに入らない列だけ(状態〜状態 2 行)
  await page.click('[data-row-key="3"] [data-ssg-col-key="status"]')
  await page.click('[data-row-key="4"] [data-ssg-col-key="status"]', { modifiers: ['Shift'] })
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('status-col')
  // 5) 行の選択(行番号を押す)
  await page.click('.ssg-row-header-cell >> text="5"').catch(() => {})
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('row-select')
  // 6) Ctrl+A(5,000 行 × 10 列 = 50,000 セル > 20,000)
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+a')
  await clearClip(); const t0 = Date.now(); await page.keyboard.press('Control+c'); await readClip('ctrl-a'); console.log('  Ctrl+A のコピー', Date.now() - t0, 'ms')
  // 7) 2,000 行 × 10 列 = 20,000 セル(上限ちょうど)と 2,001 行
  for (const [n, name] of [[2000, 'exact-20000'], [2001, 'over-20000']]) {
    await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]')
    await page.evaluate((n) => window.__app.grid().selectRange({ start: { row: 0, col: 0 }, end: { row: n - 1, col: 9 } }), n).catch((e) => console.log('selectRange', e.message))
    await page.waitForTimeout(200)
    await clearClip(); const t1 = Date.now(); await page.keyboard.press('Control+c'); await readClip(name); console.log('  ', name, Date.now() - t1, 'ms')
  }
  // 8) ダークでコピー
  await page.click('[data-testid=dark]')
  await page.waitForTimeout(300)
  await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]')
  await page.click('[data-row-key="6"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await clearClip(); await page.keyboard.press('Control+c'); await readClip('range-all-cols-dark')
  await shot(page, `copy-${tag}-dark`)
  await page.click('[data-testid=dark]')
  // 9) 切り取り(見出しを入れない)
  await page.click('[data-row-key="8"] [data-ssg-col-key="borrower"]')
  await page.click('[data-row-key="9"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await clearClip(); await page.keyboard.press('Control+x'); await readClip('cut')
  await page.keyboard.press('Escape')
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE') && !l.includes('React DevTools')).join('\n').slice(0, 3000))
  await browser.close()
})()
