const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('?rows=30');
  await page.click('#btn-add'); await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const el = document.querySelector('.ssg-row-header-cell--new');
    const out = [];
    for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; }
      const walk = (rs) => { for (const rule of rs) { if (rule.cssRules && !rule.selectorText) walk(rule.cssRules); else if (rule.selectorText && rule.style && rule.style.color) { try { if (el.matches(rule.selectorText)) out.push(rule.selectorText + ' { color: ' + rule.style.color + ' }'); } catch {} } } };
      walk(rules); }
    return { computed: getComputedStyle(el).color, accent: getComputedStyle(el).getPropertyValue('--ssg-accent'), cls: el.className, rules: out, active: el.closest('.ssg-body-row')?.className };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
