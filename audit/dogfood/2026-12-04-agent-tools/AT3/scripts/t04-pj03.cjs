const { open, shot, ask, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  // 初期(工程は閉じている)で「PJ03 の作業を上から読んで」
  out.claude = await ask(page, 'claude', 'PJ03 の作業を上から読んで')
  out.shot = await shot(page, '04-pj03-claude')
  out.visible34 = await page.evaluate(() => window.__at3.grid().getRowKey(34))
  // すべて開いてからもう一度(OpenAI)
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  out.openaiExpanded = await ask(page, 'openai', 'PJ03 の作業を上から読んで')
  out.console = consoleLog
  save('t04-pj03', out)
  const brief = (r) => r.calls.map((c) => ({ name: c.name, input: c.input, out: c.output.ok === false ? c.output.error : c.name.endsWith('read_rows') ? { start: c.output.start, keys: c.output.rows.map((x) => x.key).slice(0, 8) } : c.name.endsWith('go_to_row') ? c.output : 'ok' }))
  console.log(JSON.stringify({ claude: brief(out.claude), claudeLog: out.claude.log, visible34: out.visible34, openai: brief(out.openaiExpanded), openaiLog: out.openaiExpanded.log, console: consoleLog }, null, 1))
  await browser.close()
})()
