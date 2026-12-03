// セルを編集中(エディタを開いたまま)に「すべて置換」「置換」を押す
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const memo = (id) => app((id) => window.__app.rows().find((r) => r.id === id).memo, id)
  for (const which of ['すべて置換', '置換']) {
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
    await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(300)
    await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社')
    // 行 2 のメモ(空)を編集中にする
    await page.click('[data-row-key="20"] [data-ssg-col-key="memo"]')
    await page.keyboard.type('travel')
    await page.keyboard.type('旧本社へ返す')
    await page.waitForTimeout(150)
    console.log('  エディタ', await app(() => document.activeElement.tagName + ' ' + document.activeElement.value))
    const n0 = await app(() => window.__app.rowsChangeLog().length)
    if (which === 'すべて置換') await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")')
    else await page.click('.ssg-find-bar-text-btn >> nth=0')
    await page.waitForTimeout(800)
    const log = await app((n0) => window.__app.rowsChangeLog().slice(n0), n0)
    const curRow = await app(() => document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key'))
    console.log('  カレントの行', curRow, JSON.stringify(await app(() => window.__app.findState())))
    console.log(`[${which}] 行 20 のメモ「${await memo(20)}」 行 7「${await memo(7)}」 onRowsChange ${log.length} 回 知らせ「${await page.textContent('.ssg-find-bar-message')}」 件数 ${await page.textContent('.ssg-find-bar-count')}`)
    // 元に戻す 1 回で何が戻るか
    await page.click('[data-testid=undo]'); await page.waitForTimeout(300)
    console.log(`  元に戻す 1 回: 行 20「${await memo(20)}」 行 7「${await memo(7)}」`)
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]')).join('\n').slice(0, 1500))
  await browser.close()
})()
