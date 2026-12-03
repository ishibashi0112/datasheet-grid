// Ctrl+Enter(一括入力)を種類の違う行にまたがって
const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const vals = (ids) => page.evaluate((ids) => ids.map(id => { const r = window.__rows().find(x => x.id === id); return `${id}(${r.kind})=${JSON.stringify(r.value)}` }), ids)
  const ids = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `S${String(a + i).padStart(4, '0')}`)
  const run = async (label, from, to, activeAtEnd, text) => {
    const list = ids(from, to)
    const before = await vals(list)
    if (activeAtEnd) {
      await selectCell(page, list[list.length - 1], 'value')
      for (let i = 1; i < list.length; i++) await k.press('Shift+ArrowUp')
    } else {
      await selectCell(page, list[0], 'value')
      for (let i = 1; i < list.length; i++) await k.press('Shift+ArrowDown')
    }
    await k.type(text); await page.waitForTimeout(150)
    await k.press('Control+Enter'); await page.waitForTimeout(250)
    console.log(`${label} text=${JSON.stringify(text)}\n   before: ${before.join(' | ')}\n   after:  ${(await vals(list)).join(' | ')}`)
  }
  await run('A time のみ', 10, 10, false, '9:30')
  await run('B time→number', 10, 11, false, '10:45')
  await run('C time→datetime(上が active)', 6, 7, false, '9:30')
  await run('D date→time', 25, 26, false, '12/24')
  await run('E time(list)→datetime', 15, 16, false, '7:00')
  await run('F number,select,multi(上が number)', 42, 44, false, '42')
  await run('G datetime が active、上へ time', 46, 47, true, '11:11')
  await run('H text→number→select', 61, 63, false, 'abc')
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
