import { createGridAgentTools } from '@ishibashi0112/spreadsheet-grid-core'
const columns = [
  { key: 'id', title: '顧客ID', readOnly: true, filterType: 'text' },
  { key: 'region', title: '地域', editable: true, editor: { type: 'select', options: [{value:'関東',label:'関東'}] }, filterType: 'set' },
  { key: 'rank', title: 'ランク', editable: true, editor: { type: 'select', options: [{value:'gold',label:'ゴールド'}] }, filterType: 'set' },
  { key: 'sales', title: '年間売上', editable: true, editor: { type: 'number' }, filterType: 'number' },
  { key: 'creditNote', title: '与信', editable: true, filterType: 'text' },
]
const t = createGridAgentTools({ grid: () => null, columns, name: 'customers', columnHints: { creditNote: false }, readRows: true, readSelection: true, editCells: true })
console.log(JSON.stringify(t.definitions, null, 1))
console.log(JSON.stringify(await t.execute('customers_get_view', {})))
