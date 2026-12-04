// 開発時の EFFECT_WRITES_OWN_SOURCE "newRow" がどの操作で出るか(1 段ずつ)
const { open, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const steps = []
  const mark = async (label, fn) => {
    const n0 = consoleLog.length
    await fn()
    await page.waitForTimeout(400)
    steps.push({ label, warnings: consoleLog.slice(n0).filter((l) => l.includes('EFFECT_')).map((l) => l.slice(0, 80)) })
  }
  const exec = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  await mark('go_to_row PJ03', () => exec('tasks_go_to_row', { rowKey: 'PJ03', index: null, column: 'name' }))
  await mark('read_rows 10', () => exec('tasks_read_rows', { start: 10, count: 30, columns: null }))
  await mark('すべて開く(ボタン)', () => page.getByRole('button', { name: 'すべて開く' }).click())
  await mark('go_to_row PJ03 again', () => exec('tasks_go_to_row', { rowKey: 'PJ03', index: null, column: 'name' }))
  await mark('すべて閉じる', () => page.getByRole('button', { name: 'すべて閉じる' }).click())
  await mark('すべて開く 2', () => page.getByRole('button', { name: 'すべて開く' }).click())
  await mark('expandAllTreeRows (API)', () => page.evaluate(() => { window.__at3.grid().collapseAllTreeRows(); window.__at3.grid().expandAllTreeRows() }))
  save('t18-newrow-warning', { steps, console: consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 400)) })
  console.log(JSON.stringify(steps, null, 1))
  await browser.close()
})()
