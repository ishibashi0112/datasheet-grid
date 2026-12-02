const { setup } = require('./lib.cjs')
;(async () => {
  const t = await setup({ label: 'others2' })
  const { page, wait, key, step, go, ev, clickCell, shot, logs } = t
  t.info = {}
  step('S5 SSRM: Ctrl+Enter 一括入力')
  await go('ssrm', 'ssrm')
  await wait(500)
  await clickCell('ssrm', 30, 'name')
  await clickCell('ssrm', 33, 'name', { shift: true })
  await page.keyboard.type('ABC')
  await page.keyboard.press('Control+Enter')
  await wait(700)
  t.info.S5 = { log: (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`), names: await ev(() => [30, 31, 32, 33].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="name"]`)?.innerText)), sel: await ev(() => window.__e6.grids.ssrm.getSelection()) }
  step('S6 SSRM: Ctrl+; は文字の列へ今日の日付')
  await clickCell('ssrm', 40, 'name')
  await key('Control+;')
  await wait(600)
  t.info.S6 = { log: (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`), name: await ev(() => document.querySelector('.ssg-body-row[data-row-key="40"] [data-ssg-col-key="name"]')?.innerText) }
  step('G2b 2 つ目のグループの最初の葉で Ctrl+D')
  await go('group', 'group')
  // 最初のグループを閉じて 2 つ目のグループの葉を見せる
  const info = await ev(() => {
    const g = window.__e6.grids.group
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')]
    return rows.slice(0, 40).map((r) => `${r.getAttribute('data-row-key') ?? 'G:' + r.innerText.replace(/\s+/g, ' ').slice(0, 20)}`)
  })
  t.info.G2bRows = info
  // 1 つ目の担当グループの最後の葉と、次の担当グループの最初の葉
  let prevLeaf = null, target = null
  for (let i = 1; i < info.length; i += 1) {
    if (info[i].startsWith('G:') && i > 2 && !info[i - 1].startsWith('G:')) { prevLeaf = info[i - 1]; target = info.slice(i).find((k) => !k.startsWith('G:')); break }
  }
  t.info.G2bPair = { prevLeaf, target }
  if (target) {
    const vals = () => ev(([a, b]) => window.__e6.app.groupRows().filter((r) => r.id === a || r.id === b).map((r) => `${r.id}:${r.product}:${r.rep}:${r.region}`), [prevLeaf, target])
    t.info.G2bBefore = await vals()
    await clickCell('group', target, 'product')
    await key('Control+d')
    t.info.G2bAfter = await vals()
    await shot('G2b-after')
  }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
