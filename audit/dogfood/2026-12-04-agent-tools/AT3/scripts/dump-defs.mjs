import { createGridAgentTools } from '@ishibashi0112/spreadsheet-grid-core'
const MEMBERS = [{ value: 'u01', label: '佐藤 花子' }, { value: 'u02', label: '鈴木 一郎' }]
const PROGRESS = [{ value: 'todo', label: '未着手' }, { value: 'doing', label: '進行中' }, { value: 'review', label: 'レビュー中' }, { value: 'done', label: '完了' }]
const columns = [
  { key: 'name', title: '作業名', width: 280, editable: true, filterType: 'text' },
  { key: 'assignees', title: '担当', width: 220, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: MEMBERS } },
  { key: 'startDate', title: '開始日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'hours', title: '工数', width: 90, editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum', filterType: 'number', validationMode: 'reject' },
  { key: 'progress', title: '進み', width: 110, editable: true, editor: { type: 'select', options: PROGRESS }, filterType: 'set' },
  { key: 'secretMemo', title: '社外秘メモ', width: 260, editable: true, filterType: 'text' },
]
const t = createGridAgentTools({ grid: () => null, columns, name: 'tasks', description: 'プロジェクトの作業の木', columnHints: { hours: '時間', secretMemo: false }, readRows: true, readSelection: true, editCells: true })
console.log(JSON.stringify(t.definitions, null, 2))
console.log('TOOLS annotations', JSON.stringify(t.tools.map(x => [x.name, x.annotations])))
const r = await t.execute('tasks_get_view', {})
console.log('no grid get_view ->', JSON.stringify(r))
