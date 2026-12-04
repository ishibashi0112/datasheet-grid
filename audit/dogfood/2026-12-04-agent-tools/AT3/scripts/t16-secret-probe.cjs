// 本番ビルド: AI に見せない列の値を、検索の件数から当てられるか(契約金額)
const { open, ask, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const v = (search) => ({ name: 'P_set_view', input: { mode: 'replace', filters: [], sort: null, search, hide: [], show: [] } })
  const r = (start) => ({ name: 'P_read_rows', input: { start, count: 1, columns: ['name'] } })
  const seq = [[v('契約金額 3100')], [v('契約金額 3200')], [r(0)], [v('契約金額 3300')], [v('12,000円')], [r(0)]]
  const res = await ask(page, 'openai', `!seq ${JSON.stringify(seq)}`)
  const out = res.calls.map((c) => ({ name: c.name, input: JSON.parse(c.input), output: c.output }))
  out.push({ console: consoleLog.filter((l) => !l.includes('[vite]')) })
  save('t16-secret-probe', out)
  console.log(JSON.stringify(out.map((o) => o.name ? { n: o.name, s: o.input.search ?? o.input.start, out: o.output.rowCounts ?? o.output } : o)))
  await browser.close()
})()
