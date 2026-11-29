// Collect any CJK text / attributes in the document (excluding our own app text which is English)
async function jpScan(page, label) {
  const found = await page.evaluate(() => {
    const re = /[　-〿぀-ヿ一-鿿＀-￯]/;
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (re.test(n.nodeValue)) out.push(`text: "${n.nodeValue.trim().slice(0, 60)}" in <${n.parentElement.tagName.toLowerCase()} class="${(n.parentElement.className || '').toString().slice(0, 60)}">`);
    }
    document.querySelectorAll('*').forEach((el) => {
      for (const a of el.getAttributeNames()) {
        const v = el.getAttribute(a);
        if (v && re.test(v)) out.push(`attr ${a}="${v.slice(0, 60)}" on <${el.tagName.toLowerCase()} class="${(el.className || '').toString().slice(0, 60)}">`);
      }
    });
    return out;
  });
  console.log(`[jp:${label}] ${found.length ? '\n  ' + found.join('\n  ') : 'none'}`);
  return found;
}
module.exports = { jpScan };
