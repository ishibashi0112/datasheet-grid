const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--enable-features=WebMCP'] });
  console.log('version', b.version());
  const p = await b.newPage();
  await p.goto('about:blank');
  const r = await p.evaluate(() => ({
    doc: typeof document.modelContext,
    nav: typeof navigator.modelContext,
    keys: document.modelContext ? Object.getOwnPropertyNames(Object.getPrototypeOf(document.modelContext)) : null,
  }));
  console.log(JSON.stringify(r));
  await b.close();
})();
