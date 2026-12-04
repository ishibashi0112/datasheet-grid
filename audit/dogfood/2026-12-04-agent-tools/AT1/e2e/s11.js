const { open, ask } = require('./lib');
const count = (page) => page.evaluate(() => window.__log.filter((e) => e.kind === 'agentTools').length);
(async () => {
  const { browser, page, logs, chatBodies } = await open();
  console.log('load', await count(page));
  await ask(page, '在庫 10 以下の東京の品を少ない順に');
  console.log('after AI filter', await count(page));
  await page.locator('[role="gridcell"]').nth(9).click();
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after human edit', await count(page));
  await page.getByPlaceholder('グローバルフィルター').fill('ナット');
  await page.waitForTimeout(600);
  console.log('after global filter', await count(page));
  await ask(page, 'C-1234 へ移って');
  console.log('after C-1234', await count(page));
  // 2 つ目の頼みの body に、前の頼みの道具の結果(出力)が入っているか
  const last = chatBodies[chatBodies.length - 1];
  const prevAssistant = last.messages.filter((m) => m.role === 'assistant')[0];
  const toolParts = prevAssistant.parts.filter((p) => p.type.startsWith('tool-'));
  console.log('history: messages', last.messages.length, 'first assistant tool parts', toolParts.length, 'states', [...new Set(toolParts.map((p) => p.state))].join(','), 'has output', toolParts.every((p) => p.output && p.output.ok !== undefined));
  console.log('body size KB', (JSON.stringify(last).length / 1024).toFixed(1), 'tools defs KB', (JSON.stringify(last.tools).length / 1024).toFixed(1));
  console.log(logs.join('\n'));
  await browser.close();
})();
