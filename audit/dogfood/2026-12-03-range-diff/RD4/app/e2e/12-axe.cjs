const fs = require('fs')
const path = require('path')
const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
const axeSrc = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
async function runAxe(page, label, include = '.app > .ssg-root') {
  await page.addScriptTag({ content: axeSrc }).catch(() => {})
  const res = await page.evaluate(async (inc) => {
    const r = await window.axe.run({ include: [inc] }, { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} :: ${n.failureSummary.split('\n').slice(0, 3).join(' / ')}`) }))
  }, include)
  console.log(`=== ${label}: ${res.length} violations`)
  for (const v of res) console.log(` - ${v.id} (${v.impact}) x${v.n}: ${v.help}\n     ${v.nodes.join('\n     ')}`)
}
;(async () => {
  const { browser, page, logs } = await open({ query: '?deco=extra' })
  await runAxe(page, 'initial')
  // アクティブセルを範囲の飾りの中・変更のセルへ
  await page.evaluate(() => window.__rd4.main().goToNextChange())
  await page.waitForTimeout(300)
  await runAxe(page, 'active on changed+decorated')
  // 削除の行へ(目印)
  await page.evaluate(() => window.__rd4.main().goToNextChange())
  await page.waitForTimeout(300)
  await runAxe(page, 'target on removed row')
  // showOriginal
  await page.getByLabel('前の文も並べる').check()
  await page.waitForTimeout(400)
  await runAxe(page, 'showOriginal')
  await page.getByLabel('変更のある条だけ').check()
  await page.waitForTimeout(400)
  await runAxe(page, 'changedOnly')
  await page.getByLabel('前の文も並べる').uncheck()
  await page.getByLabel('変更のある条だけ').uncheck()
  // ページ全体
  await runAxe(page, 'whole page', 'body')
  // ダイアログを開いて
  await page.getByRole('button', { name: 'ダイアログで開く' }).click()
  await page.waitForTimeout(600)
  await runAxe(page, 'dialog grid', 'dialog .ssg-root')
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
