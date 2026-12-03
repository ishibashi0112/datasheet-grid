// grouping ①: グループツリー構築(buildGroupTree)と開閉適用 flatten(flattenGroupTree)の
//   仕様テストです。要点:
//     - グループ順は入力 order 上の初出順、同値の不連続 leaf も 1 グループへ集約。
//     - bucket は型タグ付き文字列(数値 1 と文字列 '1' は別グループ、空値は「(空白)」へ集約)。
//     - displayOrder のエンコード(>= 0 = source index / < 0 = groups index)。
//     - collapsed は「グループ行自身は表示・配下は非表示」。
import { describe, it, expect } from 'vitest';
import {
  GROUP_EMPTY_LABEL,
  GROUP_ROW_KEY_PREFIX,
  buildGroupTree,
  collectAllGroupKeys,
  collectGroupingColumns,
  flattenGroupTree,
  groupIndexOfOrderValue,
  groupRowKey,
  isGroupOrderValue,
  resolveGroupLabel,
} from './grouping';
import { createSourceOrder } from './filtering';
import type { GridColumn, GridGroupRow } from '../model/gridTypes.unbound';

type Row = Record<string, unknown>;

const col = (key: string, extra?: Partial<GridColumn<Row>>): GridColumn<Row> => ({
  key,
  width: 100,
  ...extra,
});

// 2 階層(region → rep)の基本データです。関東/佐藤 が order 上で不連続になるよう並べています。
const ROWS: Row[] = [
  { region: '関東', rep: '佐藤', qty: 10, amt: 100 }, // 0
  { region: '関西', rep: '田中', qty: 20, amt: 200 }, // 1
  { region: '関東', rep: '高橋', qty: 30, amt: 300 }, // 2
  { region: '関東', rep: '佐藤', qty: 40, amt: 400 }, // 3
  { region: '関西', rep: '田中', qty: 50, amt: 500 }, // 4
];

const REGION = col('region', { rowGroup: true });
const REP = col('rep', { rowGroup: true });
const QTY = col('qty', { aggFunc: 'sum' });
const AMT = col('amt', { aggFunc: 'avg' });

// flatten 結果を「ラベル or source index」の配列へ落とすヘルパです(期待値の可読化)。
const describeDisplay = (
  displayOrder: Int32Array,
  groups: GridGroupRow[],
): (string | number)[] =>
  Array.from(displayOrder, (value) =>
    isGroupOrderValue(value)
      ? `${'>'.repeat(groups[groupIndexOfOrderValue(value)].level + 1)}${groups[groupIndexOfOrderValue(value)].label}`
      : value,
  );

describe('collectGroupingColumns', () => {
  it('rowGroup 列(出現順)と aggFunc 列を取り出す', () => {
    const columns = [QTY, REGION, col('memo'), REP, AMT];
    const { groupColumns, aggColumns } = collectGroupingColumns(columns);
    expect(groupColumns.map((c) => c.key)).toEqual(['region', 'rep']);
    expect(aggColumns.map((c) => c.key)).toEqual(['qty', 'amt']);
  });
});

describe('buildGroupTree', () => {
  // 追加(1.2.0 の確かめ直し H): includeGroupingInState で保存するキーに NUL を入れない(PostgreSQL の text / jsonb が受け付けない)。
  it('グループのキーに NUL(\\u0000)を含めず、JSON で往復しても同じ', () => {
    const tree = buildGroupTree(ROWS, createSourceOrder(ROWS.length), [REGION, REP], []);
    const keys = collectAllGroupKeys(tree);
    expect(keys.length).toBeGreaterThan(2);
    for (const key of keys) {
      expect(key.includes('\u0000')).toBe(false);
      expect(JSON.parse(JSON.stringify(key))).toBe(key);
    }
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('初出順のグループ階層を構築し、不連続な同値 leaf を 1 グループへ集約する', () => {
    const tree = buildGroupTree(
      ROWS,
      createSourceOrder(ROWS.length),
      [REGION, REP],
      [],
    );
    expect(tree.roots.map((n) => n.groupRow.label)).toEqual(['関東', '関西']);
    expect(tree.groupCount).toBe(5); // 関東 / 関西 + 佐藤 / 高橋 / 田中
    const kanto = tree.roots[0];
    expect(kanto.groupRow.level).toBe(0);
    expect(kanto.groupRow.leafCount).toBe(3);
    expect(kanto.children.map((n) => n.groupRow.label)).toEqual([
      '佐藤',
      '高橋',
    ]);
    // 不連続だった 関東/佐藤(source 0 と 3)が 1 ノードに集約される。
    expect(kanto.children[0].leafSourceIndexes).toEqual([0, 3]);
    expect(kanto.children[0].groupRow.leafCount).toBe(2);
    // 最下層でないノードは leaf を直接持たない。
    expect(kanto.leafSourceIndexes).toEqual([]);
  });

  it('入力 order の並びがグループの初出順に反映される(ソートとの合成)', () => {
    // 関西の行を先頭にした order。
    const order = Int32Array.from([1, 4, 0, 2, 3]);
    const tree = buildGroupTree(ROWS, order, [REGION], []);
    expect(tree.roots.map((n) => n.groupRow.label)).toEqual(['関西', '関東']);
  });

  it('組み込み集計が全階層で確定する', () => {
    const tree = buildGroupTree(
      ROWS,
      createSourceOrder(ROWS.length),
      [REGION, REP],
      [QTY, AMT],
    );
    const kanto = tree.roots[0];
    expect(kanto.groupRow.aggregates).toEqual({ qty: 80, amt: (100 + 300 + 400) / 3 });
    const sato = kanto.children[0];
    expect(sato.groupRow.aggregates).toEqual({ qty: 50, amt: 250 });
  });

  it('カスタム集計関数へ values / rows / column が渡り、返り値が aggregates に載る', () => {
    const calls: { values: unknown[]; rowCount: number; columnKey: string }[] =
      [];
    const rangeColumn = col('qty', {
      aggFunc: ({ values, rows, column }) => {
        calls.push({ values, rowCount: rows.length, columnKey: column.key });
        const numbers = values.map(Number);
        return Math.max(...numbers) - Math.min(...numbers);
      },
    });
    const tree = buildGroupTree(
      ROWS,
      createSourceOrder(ROWS.length),
      [REGION],
      [rangeColumn],
    );
    expect(tree.roots[0].groupRow.aggregates).toEqual({ qty: 30 }); // 関東: 40 - 10
    expect(tree.roots[1].groupRow.aggregates).toEqual({ qty: 30 }); // 関西: 50 - 20
    expect(calls).toEqual([
      { values: [10, 30, 40], rowCount: 3, columnKey: 'qty' },
      { values: [20, 50], rowCount: 2, columnKey: 'qty' },
    ]);
  });

  it('不正な aggFunc 文字列は集計をスキップする(aggregates に載らない)', () => {
    const broken = col('qty', {
      aggFunc: 'median' as unknown as 'sum',
    });
    const tree = buildGroupTree(
      ROWS,
      createSourceOrder(ROWS.length),
      [REGION],
      [broken],
    );
    expect(tree.roots[0].groupRow.aggregates).toEqual({});
  });

  it('空値(null / undefined / 空文字)は 1 つの「(空白)」グループへ集約される', () => {
    const rows: Row[] = [
      { region: null, qty: 1 },
      { region: '', qty: 2 },
      { qty: 3 }, // region undefined
      { region: '関東', qty: 4 },
    ];
    const tree = buildGroupTree(
      rows,
      createSourceOrder(rows.length),
      [REGION],
      [],
    );
    expect(tree.roots.map((n) => n.groupRow.label)).toEqual([
      GROUP_EMPTY_LABEL,
      '関東',
    ]);
    expect(tree.roots[0].groupRow.value).toBeNull();
    expect(tree.roots[0].groupRow.leafCount).toBe(3);
  });

  it('配列(複数選択の値)は空の配列を「(空白)」へ、ほかは要素の並びで分け、名前はセルと同じ文字(1.11.0 / レビュー EA-11)', () => {
    const SKILLS = col('skills', {
      rowGroup: true,
      editor: {
        type: 'select',
        multiple: true,
        options: [
          { value: 'ts', label: 'TypeScript' },
          { value: 'go', label: 'Go' },
        ],
      },
    });
    const rows: Row[] = [{ skills: ['ts', 'go'] }, { skills: [] }, { skills: 'ts,go' }, { skills: null }, { skills: ['ts', 'go'] }];
    const tree = buildGroupTree(rows, createSourceOrder(rows.length), [SKILLS], []);
    expect(tree.roots.map((n) => [n.groupRow.label, n.groupRow.leafCount])).toEqual([
      ['TypeScript、Go', 2],
      [GROUP_EMPTY_LABEL, 2],
      ['ts,go', 1],
    ]);
  });

  // 追加(1.11.0 の実アプリの点検 ED6-01)
  it('配列は値の集まりで分ける(並びの違う ["go", "ts"] と ["ts", "go"] は同じグループ)', () => {
    const SKILLS = col('skills', {
      rowGroup: true,
      editor: {
        type: 'select',
        multiple: true,
        options: [
          { value: 'ts', label: 'TypeScript' },
          { value: 'go', label: 'Go' },
        ],
      },
    });
    const rows: Row[] = [{ skills: ['ts', 'go'] }, { skills: ['go', 'ts'] }, { skills: ['go'] }, { skills: ['go', 'go'] }];
    const tree = buildGroupTree(rows, createSourceOrder(rows.length), [SKILLS], []);
    expect(tree.roots.map((n) => [n.groupRow.label, n.groupRow.leafCount])).toEqual([
      ['TypeScript、Go', 2],
      ['Go', 2],
    ]);
  });

  it('数値 1 と文字列 "1" は別グループになる(型タグ付き bucket)', () => {
    const rows: Row[] = [{ region: 1 }, { region: '1' }, { region: 1 }];
    const tree = buildGroupTree(
      rows,
      createSourceOrder(rows.length),
      [REGION],
      [],
    );
    expect(tree.roots).toHaveLength(2);
    expect(tree.roots[0].groupRow.leafCount).toBe(2);
    expect(tree.roots[1].groupRow.leafCount).toBe(1);
    expect(tree.roots[0].groupRow.groupKey).not.toBe(
      tree.roots[1].groupRow.groupKey,
    );
  });

  it('rows が空なら空ツリーを返す', () => {
    const tree = buildGroupTree([], createSourceOrder(0), [REGION], [QTY]);
    expect(tree.roots).toEqual([]);
    expect(tree.groupCount).toBe(0);
  });
});

// 追加(段階 2 DU-24): 集計のある列の並べ替えでは、同じ親の下のグループをその集計値の順に並べる。
//   数量の合計: 関東 80(佐藤 50 / 高橋 30)、関西 70(田中 70)。
describe('buildGroupTree の集計値の順(DU-24)', () => {
  const labels = (sort: Parameters<typeof buildGroupTree>[4]) => {
    const tree = buildGroupTree(ROWS, createSourceOrder(ROWS.length), [REGION, REP], [QTY, AMT], sort);
    return tree.roots.map((root) => [root.groupRow.label, root.children.map((child) => child.groupRow.label)]);
  };

  it('集計のある列の昇順 / 降順で、各階層のグループがその集計値の順に並ぶ', () => {
    expect(labels([{ columnKey: 'qty', direction: 'asc' }])).toEqual([
      ['関西', ['田中']],
      ['関東', ['高橋', '佐藤']],
    ]);
    expect(labels([{ columnKey: 'qty', direction: 'desc' }])).toEqual([
      ['関東', ['佐藤', '高橋']],
      ['関西', ['田中']],
    ]);
  });

  it('グループ元の列の条件が先にある階層は初出順のまま、その下の階層は後ろの集計の条件で並ぶ', () => {
    expect(
      labels([
        { columnKey: 'region', direction: 'asc' },
        { columnKey: 'qty', direction: 'asc' },
      ]),
    ).toEqual([
      ['関東', ['高橋', '佐藤']],
      ['関西', ['田中']],
    ]);
    // 下の階層のグループ元の列は上の階層では飛ばし、その階層で止める。
    expect(
      labels([
        { columnKey: 'rep', direction: 'desc' },
        { columnKey: 'qty', direction: 'asc' },
      ]),
    ).toEqual([
      ['関西', ['田中']],
      ['関東', ['佐藤', '高橋']],
    ]);
  });

  it('集計の無い列 / 並べ替えなし / 引数なしは初出順のまま', () => {
    const firstSeen = [
      ['関東', ['佐藤', '高橋']],
      ['関西', ['田中']],
    ];
    expect(labels([{ columnKey: 'memo', direction: 'desc' }])).toEqual(firstSeen);
    expect(labels([])).toEqual(firstSeen);
    expect(labels(undefined)).toEqual(firstSeen);
  });

  it('同じ集計値は次の条件で決め、それでも同じなら初出順。空の集計値は昇順でも降順でも末尾', () => {
    const rows: Row[] = [
      { region: 'A', qty: 10, amt: 1 },
      { region: 'B', qty: null, amt: 5 },
      { region: 'C', qty: 10, amt: 9 },
      { region: 'D', qty: 20, amt: 1 },
    ];
    const order = (sort: Parameters<typeof buildGroupTree>[4]) =>
      buildGroupTree(rows, createSourceOrder(rows.length), [REGION], [col('qty', { aggFunc: 'max' }), AMT], sort).roots.map(
        (root) => root.groupRow.label,
      );
    expect(order([{ columnKey: 'qty', direction: 'desc' }])).toEqual(['D', 'A', 'C', 'B']);
    expect(order([{ columnKey: 'qty', direction: 'asc' }])).toEqual(['A', 'C', 'D', 'B']);
    expect(
      order([
        { columnKey: 'qty', direction: 'asc' },
        { columnKey: 'amt', direction: 'desc' },
      ]),
    ).toEqual(['C', 'A', 'D', 'B']);
  });
});

describe('flattenGroupTree', () => {
  const tree = buildGroupTree(
    ROWS,
    createSourceOrder(ROWS.length),
    [REGION, REP],
    [],
  );

  it('全展開時は DFS 順(グループ行 → 配下)で並ぶ', () => {
    const { displayOrder, groups } = flattenGroupTree(tree, new Set());
    expect(describeDisplay(displayOrder, groups)).toEqual([
      '>関東',
      '>>佐藤',
      0,
      3,
      '>>高橋',
      2,
      '>関西',
      '>>田中',
      1,
      4,
    ]);
    // エンコード: 負値は groups の index(-値 - 1)を指す。
    expect(isGroupOrderValue(displayOrder[0])).toBe(true);
    expect(groups[groupIndexOfOrderValue(displayOrder[0])].label).toBe('関東');
    expect(isGroupOrderValue(displayOrder[2])).toBe(false);
  });

  it('最上位を collapsed にすると配下(子グループ + leaf)が消え、グループ行自身は残る', () => {
    const kantoKey = tree.roots[0].groupRow.groupKey;
    const { displayOrder, groups } = flattenGroupTree(tree, new Set([kantoKey]));
    expect(describeDisplay(displayOrder, groups)).toEqual([
      '>関東',
      '>関西',
      '>>田中',
      1,
      4,
    ]);
  });

  it('子グループの collapsed はその leaf のみ隠す', () => {
    const satoKey = tree.roots[0].children[0].groupRow.groupKey;
    const { displayOrder, groups } = flattenGroupTree(tree, new Set([satoKey]));
    expect(describeDisplay(displayOrder, groups)).toEqual([
      '>関東',
      '>>佐藤',
      '>>高橋',
      2,
      '>関西',
      '>>田中',
      1,
      4,
    ]);
  });

  it('未知の collapsed キーは無視される(全展開と同じ)', () => {
    const { displayOrder } = flattenGroupTree(tree, new Set(['存在しないキー']));
    expect(displayOrder).toHaveLength(10);
  });
});

describe('補助 API', () => {
  it('collectAllGroupKeys は DFS 順で groupCount ぶんのキーを返す', () => {
    const tree = buildGroupTree(
      ROWS,
      createSourceOrder(ROWS.length),
      [REGION, REP],
      [],
    );
    const keys = collectAllGroupKeys(tree);
    expect(keys).toHaveLength(tree.groupCount);
    expect(new Set(keys).size).toBe(keys.length);
    // 親キーは子キーの接頭辞になる(階層パス連結)。
    expect(keys[1].startsWith(keys[0])).toBe(true);
  });

  it('groupRowKey は leaf の行キーと衝突しない接頭辞空間を持つ', () => {
    const tree = buildGroupTree(ROWS, createSourceOrder(ROWS.length), [REGION], []);
    const key = groupRowKey(tree.roots[0].groupRow);
    expect(typeof key).toBe('string');
    expect(String(key).startsWith(GROUP_ROW_KEY_PREFIX)).toBe(true);
  });
});

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08 / I-01): グループ行の見出しの文字(列の groupLabel)。
describe('groupLabel', () => {
  type CodeRow = { region: string | null; amount: number };
  const NAMES: Record<string, string> = { kanto: '関東', chubu: '中部' };
  const codeRows: CodeRow[] = [
    { region: 'kanto', amount: 1 },
    { region: 'chubu', amount: 2 },
    { region: null, amount: 3 },
  ];
  const regionColumn = (extra: Partial<GridColumn<CodeRow>>): GridColumn<CodeRow> => ({
    key: 'region',
    title: '地域',
    width: 100,
    rowGroup: true,
    valueFormatter: ({ value }) => NAMES[String(value)] ?? String(value ?? ''),
    ...extra,
  });
  const labelsOf = (column: GridColumn<CodeRow>) =>
    buildGroupTree(codeRows, createSourceOrder(codeRows.length), [column], []).roots.map((node) => node.groupRow.label);

  it("既定と 'value' は値の文字(1.0 と同じ)。空白のグループは「(空白)」", () => {
    expect(labelsOf(regionColumn({}))).toEqual(['kanto', 'chubu', GROUP_EMPTY_LABEL]);
    expect(labelsOf(regionColumn({ groupLabel: 'value' }))).toEqual(['kanto', 'chubu', GROUP_EMPTY_LABEL]);
  });

  it("'formatted' は列の valueFormatter(無ければ値の文字)", () => {
    expect(labelsOf(regionColumn({ groupLabel: 'formatted' }))).toEqual(['関東', '中部', GROUP_EMPTY_LABEL]);
    expect(labelsOf(regionColumn({ groupLabel: 'formatted', valueFormatter: undefined }))).toEqual([
      'kanto',
      'chubu',
      GROUP_EMPTY_LABEL,
    ]);
  });

  it('関数はその返り値。row はそのグループの最初の行', () => {
    const seen: unknown[] = [];
    const column = regionColumn({
      groupLabel: ({ value, row }) => {
        seen.push(row);
        return `${String(value)}(${row?.amount ?? '-'})`;
      },
    });
    expect(labelsOf(column)).toEqual(['kanto(1)', 'chubu(2)', GROUP_EMPTY_LABEL]);
    expect(seen).toEqual([codeRows[0], codeRows[1]]);
    expect(resolveGroupLabel(column, 'kanto', codeRows[0])).toBe('kanto(1)');
  });
});