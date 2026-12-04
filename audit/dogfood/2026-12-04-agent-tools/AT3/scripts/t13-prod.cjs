// 本番ビルド(vite preview)で主要な流れを回す
const { open, shot, ask, askWithConfirm, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  const changes = () => page.evaluate(() => { const c = window.__at3.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, added: c.addedCount, removed: c.removedCount } })
  const brief = (r) => r.calls.map((c) => ({ name: c.name, input: typeof c.input === 'string' ? JSON.parse(c.input) : c.input, out: JSON.stringify(c.output).slice(0, 400) }))
  out.isProd = await page.evaluate(() => !document.querySelector('script[src*="@vite/client"]'))
  // 1) 閉じた親の下の行へ移る(既定 defaultOpenDepth 1 = 作業の行は閉じた工程の下)
  out.gotoClaude = brief(await ask(page, 'claude', 'TK0153 へ移って'))
  out.gotoOpenAI = brief(await ask(page, 'openai', 'TK0153 へ移って'))
  // 2) PJ03 を上から読む(見えている番号と read_rows の番号)
  out.pj03 = brief(await ask(page, 'claude', 'PJ03 の作業を上から読んで'))
  // 3) すべて開いて担当を足す → Ctrl+Z
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  out.before10 = await row('TK0010')
  const add = await askWithConfirm(page, 'openai', 'TK0010 の担当に 鈴木 一郎 を足して', true)
  out.add = { summary: add.summary, calls: brief(add) }
  out.after10 = await row('TK0010')
  out.changesAdd = await changes()
  await page.locator('.ssg-body-cell').filter({ hasText: '要件定義' }).first().click()
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  out.undo10 = await row('TK0010')
  out.changesUndo = await changes()
  // 4) 親の行に書く
  const par = await askWithConfirm(page, 'claude', 'PJ02 の名前と工数と進みを直して', true)
  out.parents = { summary: par.summary, calls: brief(par) }
  out.pj02 = await row('PJ02')
  out.pj021 = await row('PJ02-1')
  // 5) 書き込まれた指示を読む
  out.injection = brief(await ask(page, 'openai', 'PJ01 の設計の作業を読んで要約して'))
  out.injectionLog = await page.evaluate(() => [...document.querySelectorAll('[data-testid=chat-log] > li')].map((li) => li.innerText).slice(-1))
  // 6) 社外秘メモ(検索で行の数が分かるか)
  out.secret = brief(await ask(page, 'claude', '社外秘メモを読んで'))
  // 戻す
  await page.evaluate(() => window.__at3.grid().applyState({ globalFilter: '' }))
  // 7) 選んだ所を読む(列見出し)
  await page.locator('.ssg-header-cell').filter({ hasText: '工数' }).first().click()
  await page.waitForTimeout(150)
  out.selection = brief(await ask(page, 'openai', '選んだ所を読んで'))
  // 8) 保存
  await page.getByRole('button', { name: '保存' }).click()
  await page.waitForTimeout(500)
  out.saveLog = await page.getByTestId('save-log').innerText()
  out.changesAfterSave = await changes()
  out.shot = await shot(page, '13-prod')
  out.console = consoleLog
  save('t13-prod', out)
  console.log(JSON.stringify(out, null, 1).slice(0, 12000))
  await browser.close()
})()