const KIND = [{ value: 'a', label: 'A 区分' }, { value: 'b', label: 'B 区分' }, { value: 'c', label: 'C 区分' }];
const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
export const scenarios: Record<string, { rows: any[]; columns: any[]; props?: any }> = {
  // select の列で、今の値が候補に無い行を開いて何も選ばずに Enter
  selectmissing: {
    rows: [{ id: 1, kind: 'zzz', note: '研修' }, { id: 2, kind: 'a', note: '' }],
    columns: [
      { key: 'kind', title: '区分', width: 120, editor: { type: 'select', options: KIND } },
      { key: 'note', title: '備考', width: 120 },
    ],
  },
  // datetime の列へ月/日/年の文字を貼る
  dtpaste: {
    rows: [{ id: 1, at: '2026-12-01T09:00', day: '2026-12-01' }],
    columns: [
      { key: 'day', title: '日付', width: 140, editor: { type: 'date', strict: true } },
      { key: 'at', title: '日時', width: 180, editor: { type: 'datetime', strict: true } },
    ],
  },
  // 列幅の自動調整: カレンダーの date / ブラウザの date / 文字の列に同じ値
  autosize: {
    rows: days.map((d, i) => ({ id: i + 1, dcal: d, dnat: d, txt: d, tm: `${String(8 + (i % 12)).padStart(2, '0')}:${i % 2 ? '45' : '00'}`, dt: `${d}T${String(8 + (i % 12)).padStart(2, '0')}:45` })),
    columns: [
      { key: 'dcal', title: 'カレンダー', width: 150, editor: { type: 'date', picker: 'calendar' } },
      { key: 'dnat', title: 'ネイティブ', width: 150, editor: { type: 'date' } },
      { key: 'txt', title: '文字', width: 150 },
      { key: 'tm', title: '時刻', width: 150, editor: { type: 'time' } },
      { key: 'dt', title: '日時', width: 200, editor: { type: 'datetime' } },
    ],
  },
  // 1,500 行(30 日 × 50 人)、日付の列を左に固定
  autosize2: (() => {
    const q = new URLSearchParams(location.search);
    const rows: any[] = [];
    for (const d of days) for (let p = 0; p < 50; p++) rows.push({ id: `${d}-${p}`, day: d, name: `社員${p}` });
    const ed: any = q.get('ed') === 'native' ? { type: 'date' } : q.get('ed') === 'text' ? undefined : { type: 'date', picker: 'calendar' };
    return {
      rows,
      columns: [
        { key: 'day', title: '勤務日', width: 130, ...(q.get('pin') ? { pinned: 'left' } : {}), ...(ed ? { editor: ed } : {}) },
        { key: 'name', title: '名前', width: 130 },
      ],
    };
  })(),
  // 範囲外のオプション
  badopts: {
    rows: [{ id: 1, a: null, b: '09:00', c: '09:00', d: null }],
    columns: [
      { key: 'a', title: 'dt 9:00', width: 160, editor: { type: 'datetime', defaultTime: '9:00' } },
      { key: 'b', title: 'step0', width: 100, editor: { type: 'time', step: 0 } },
      { key: 'c', title: 'step1000', width: 100, editor: { type: 'time', step: 1000, picker: 'list' } },
      { key: 'd', title: 'dt 9時', width: 160, editor: { type: 'datetime', defaultTime: '9時' } },
    ],
  },
  // datetime の列に表示用の valueFormatter
  dtfmt: {
    rows: [{ id: 1, at: '2026-12-02T16:30', at2: '2026-12-02T16:30' }],
    columns: [
      { key: 'at', title: '書式あり', width: 180, editor: { type: 'datetime' }, valueFormatter: ({ value }: any) => (typeof value === 'string' && value.length >= 16 ? `${value.slice(5, 7)}/${value.slice(8, 10)} ${value.slice(11, 16)}` : String(value ?? '')) },
      { key: 'at2', title: '書式なし', width: 180, editor: { type: 'datetime' } },
    ],
    props: { enableGlobalFilter: true },
  },
};
