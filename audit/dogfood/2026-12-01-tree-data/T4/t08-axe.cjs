const { open, shot } = require('./lib.cjs')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
async function runAxe(page, label, context = '.ssg-root') {
  await page.evaluate(axeSrc)
  const res = await page.evaluate(async (context) => {
    const r = await window.axe.run(context, { resultTypes: ['violations', 'incomplete'] })
    const pick = (list) => list.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(' '), msg: n.failureSummary?.split('\n').slice(0, 3).join(' / ') })) }))
    return { violations: pick(r.violations), incomplete: pick(r.incomplete) }
  }, context)
  console.log(`== axe: ${label} — violations ${res.violations.length}, incomplete ${res.incomplete.length}`)
  for (const v of res.violations) console.log(' V', v.id, v.impact, v.n, v.help, JSON.stringify(v.nodes))
  for (const v of res.incomplete) console.log(' ?', v.id, v.impact, v.n, v.help, JSON.stringify(v.nodes.slice(0, 1)))
  return res
}
;(async () => {
  const { browser, page, logs } = await open('/')
  console.log('axe', require('axe-core/package.json').version)
  await runAxe(page, '最初(深さ 2 まで開く)')
  await page.click('text=全部開く'); await page.waitForTimeout(400)
  await runAxe(page, '全部開く')
  // キーボードで入ってアクティブセル
  for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(200)
  await runAxe(page, 'アクティブセルあり')
  await page.keyboard.press('F2'); await page.waitForTimeout(200)
  await runAxe(page, '木の列を編集中')
  await page.keyboard.press('Escape')
  // 絞り込み
  await page.fill('.ssg-bar-input', '普通預金')
  await page.waitForTimeout(600)
  await runAxe(page, '絞り込み中(当たっていない親が薄い)')
  await shot(page, '08-filter')
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
