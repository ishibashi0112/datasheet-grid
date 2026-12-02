// 種類ごとのエディタ。editorForRow は描く途中で何度も呼ばれるので、同じ組み合わせには同じオブジェクトを返す。
import type { GridColumnEditor } from '@ishibashi0112/spreadsheet-grid'
import { OPTION_SETS, type Setting } from './data'

const cache = new Map<string, GridColumnEditor<Setting> | undefined>()

function build(row: Setting): GridColumnEditor<Setting> | undefined {
  switch (row.kind) {
    case 'text':
      return undefined // 列の editor(text)
    case 'number':
      return { type: 'number', min: row.min ?? undefined, max: row.max ?? undefined, integer: true }
    case 'select':
      return { type: 'select', options: OPTION_SETS[row.optionSet ?? 'theme'] }
    case 'multi':
      return {
        type: 'select',
        multiple: true,
        options: OPTION_SETS[row.optionSet ?? 'channel'],
        // 候補の多い組は打って絞る
        search: row.optionSet === 'region' ? true : undefined,
      }
    case 'date':
      return { type: 'date', picker: 'calendar' }
    case 'time':
      return row.key.startsWith('notify.')
        ? { type: 'time', picker: 'list', step: 30 }
        : { type: 'time', strict: true }
    case 'datetime':
      return { type: 'datetime', timeInput: true, defaultTime: '09:00' }
    case 'checkbox':
      return { type: 'checkbox' }
  }
}

export function editorForSetting(row: Setting): GridColumnEditor<Setting> | undefined {
  const key = `${row.kind}|${row.optionSet ?? ''}|${row.min ?? ''}|${row.max ?? ''}|${row.kind === 'time' && row.key.startsWith('notify.') ? 'list' : ''}`
  if (!cache.has(key)) cache.set(key, build(row))
  return cache.get(key)
}