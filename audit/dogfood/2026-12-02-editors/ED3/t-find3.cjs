const { open, shot, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/?rows=20')
  const log = (...a) => console.log(...a)
  const exp = await page.evaluate(() => {
    const rows = window.__app.rows()
    let sepAndName = 0, nameOnly = 0, uiSep = 0
    for (const r of rows) for (const k of ['labels']) {
      const LBL = { 'design-review': '設計、レビュー待ち' }
      const names = r[k]
      nameOnly += names.filter(v => v === 'design-review').length
      sepAndName += names.filter(v => v === 'design-review').length + Math.max(0, names.length - 1)
    }
    for (const r of rows) { const i = r.labels.indexOf('ui'); if (i >= 0 && i < r.labels.length - 1) uiSep++ }
    // 担当・レビュアーの区切り
    let sepPeople = 0
    for (const r of rows) sepPeople += Math.max(0, r.assignees.length - 1) + Math.max(0, r.reviewers.length - 1)
    return { nameOnly, sepAndName, sepPeople, total: sepAndName + sepPeople, uiSep }
  })
  log('expected', exp)
  await cell(page, 1, 'title').click()
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300)
  await page.keyboard.type('、'); await page.waitForTimeout(1500)
  log('find 、', await page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText.split('\n')[0]), 'visible marks', await page.evaluate(() => document.querySelectorAll('.ssg-find-mark').length))
  await page.locator('.ssg-find-bar input').fill('UI、'); await page.waitForTimeout(1500)
  log('find UI、', await page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText.split('\n')[0]), 'visible marks', await page.evaluate(() => document.querySelectorAll('.ssg-find-mark').length))
  await shot(page, 'find-ui-sep')
  await page.keyboard.press('Escape')
  const gf = page.getByPlaceholder('グローバルフィルター')
  await gf.fill('UI、'); await page.waitForTimeout(800)
  log('gf UI、', await page.evaluate(() => document.querySelector('.ssg-root').innerText.match(/行 (\d+) \/ 20/)?.[1]))
  await gf.fill('、'); await page.waitForTimeout(800)
  log('gf 、', await page.evaluate(() => document.querySelector('.ssg-root').innerText.match(/行 (\d+) \/ 20/)?.[1]))
  await browser.close()
})()
