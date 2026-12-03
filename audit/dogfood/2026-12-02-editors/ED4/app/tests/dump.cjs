// 開いたエディタの読み上げの属性を集める
async function dumpEditor(page) {
  return page.evaluate(() => {
    const attrs = (el) => {
      if (!el) return null
      const o = { tag: el.tagName.toLowerCase() }
      for (const a of el.attributes) if (a.name.startsWith('aria-') || ['role', 'type', 'inputmode', 'id', 'class', 'value', 'tabindex', 'data-ssg-ime-input', 'readonly', 'placeholder'].includes(a.name)) o[a.name] = a.value
      if ('value' in el && el.value !== undefined) o.value = el.value
      return o
    }
    const ae = document.activeElement
    const editor = document.querySelector('.ssg-cell-editor')
    const popups = [...document.querySelectorAll('[role=listbox],[role=dialog]')].filter(e => !e.closest('dialog.dialog:not([open])')).map(e => ({ ...attrs(e), text: e.textContent.slice(0, 160), optionCount: e.querySelectorAll('[role=option]').length }))
    const ids = (s) => (s || '').split(/\s+/).filter(Boolean).map((id) => ({ id, exists: !!document.getElementById(id), text: document.getElementById(id)?.textContent?.slice(0, 60) }))
    return {
      active: attrs(ae),
      activeRefs: ae ? { controls: ids(ae.getAttribute('aria-controls')), activedescendant: ids(ae.getAttribute('aria-activedescendant')), labelledby: ids(ae.getAttribute('aria-labelledby')), describedby: ids(ae.getAttribute('aria-describedby')) } : null,
      editor: attrs(editor),
      editorText: editor?.textContent?.slice(0, 120),
      popups,
    }
  })
}
module.exports = { dumpEditor }
