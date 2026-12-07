// returns UI strings containing CJK (excluding data cells)
module.exports = async function jpscan(page, label) {
  const found = await page.evaluate(() => {
    const CJK = /[　-〿぀-ヿ㐀-鿿＀-￯]/;
    const DATA = /^(Yamada Shoten \(山田商店\)|株式会社 田中工業|高橋物産|佐藤 花子|納品書同封|山田.*|.*山田.*)$/;
    const out = new Set();
    const roots = [...document.querySelectorAll('.ssg-root, .ssg-popover, .ssg-filter-popover, .ssg-menu-panel, .ssg-tooltip, .ssg-select-editor-popover, [role=dialog], [role=menu], [role=listbox]')];
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeType === 3) {
          const t = n.textContent.trim();
          if (!t || !CJK.test(t)) continue;
          const el = n.parentElement;
          if (el.closest('.ssg-body-cell')) continue;
          if (DATA.test(t)) continue;
          out.add(`text: "${t}" in <${el.tagName.toLowerCase()} class="${(el.className || '').toString().slice(0, 50)}">`);
        } else {
          for (const a of ['aria-label', 'title', 'placeholder', 'data-ssg-tooltip', 'aria-roledescription', 'aria-valuetext', 'aria-description', 'alt', 'value']) {
            const v = n.getAttribute(a);
            if (v && CJK.test(v) && !DATA.test(v) && !n.closest('.ssg-body-cell')) out.add(`${a}="${v}" on <${n.tagName.toLowerCase()} class="${(n.className || '').toString().slice(0, 50)}">`);
          }
        }
      }
    }
    return [...out];
  });
  console.log(`--- JP scan [${label}]: ${found.length}`);
  for (const f of found) console.log('   ', f);
  return found;
};
