const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const BASE = process.env.BASE || 'http://127.0.0.1:5683/'
const OUT = path.join(__dirname, '..', 'shots')
async function open() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const consoleLog = []
  page.on('console', (m) => consoleLog.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => consoleLog.push(`[pageerror] ${e.message}`))
  await page.goto(BASE)
  await page.waitForSelector('.ssg-body-cell', { timeout: 20000 })
  await page.waitForTimeout(300)
  return { browser, context, page, consoleLog }
}
async function shot(page, name) {
  const p = path.join(OUT, `${name}.png`)
  await page.screenshot({ path: p })
  return p
}
// AI に頼んで終わるまで待つ
async function ask(page, provider, text) {
  const before = await page.evaluate(() => window.__at3.doneCount)
  const calls0 = await page.evaluate(() => window.__at3.toolCalls.length)
  await page.evaluate(([p, t]) => { void window.__at3.send(t, p) }, [provider, text])
  await page.waitForFunction((b) => window.__at3.doneCount > b, before, { timeout: 30000 })
  await page.waitForTimeout(100)
  const calls = await page.evaluate((c0) => window.__at3.toolCalls.slice(c0), calls0)
  const log = await page.evaluate(() => [...document.querySelectorAll('[data-testid=chat-log] > li')].map((li) => li.innerText).slice(-3))
  return { calls, log }
}
// AI に頼み、confirm が出たら answer(true/false)で答える
async function askWithConfirm(page, provider, text, answer) {
  const before = await page.evaluate(() => window.__at3.doneCount)
  const calls0 = await page.evaluate(() => window.__at3.toolCalls.length)
  await page.evaluate(([p, t]) => { void window.__at3.send(t, p) }, [provider, text])
  const summary = await page.waitForSelector('[data-testid=confirm-summary]', { timeout: 15000 }).then((e) => e.innerText()).catch(() => null)
  if (summary !== null) {
    await page.waitForTimeout(150)
    await page.getByRole('button', { name: answer ? '書く' : 'やめる' }).click()
  }
  await page.waitForFunction((b) => window.__at3.doneCount > b, before, { timeout: 30000 })
  await page.waitForTimeout(100)
  const calls = await page.evaluate((c0) => window.__at3.toolCalls.slice(c0), calls0)
  return { summary, calls }
}
function save(name, data) {
  fs.writeFileSync(path.join(__dirname, '..', 'logs', `${name}.json`), JSON.stringify(data, null, 1))
}
module.exports = { open, shot, ask, askWithConfirm, save, BASE }
