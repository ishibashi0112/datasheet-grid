// 変更(非依存化 ①): 公開型の本体です(React 非依存)。React 型(ReactNode / CSSProperties / Ref)は
//   直接 import せず、フレームワーク束ね型 F(GridFrameworkTypes)経由で F['node'](描画ノード)/
//   F['style'](インライン style)として参照します。React 版の束縛は model/gridTypes.ts
//   (ReactGridTypes = { node: ReactNode; style: CSSProperties } + ref prop)が与え、既存の import
//   パス・公開型名・型引数の数はそこで従来どおりに保たれます。将来の Solid 版は
//   { node: JSX.Element; style: JSX.CSSProperties } を F に渡すだけで同じ型を共用できます。
//   F に依存する型(25 個)だけが末尾に F を持ち、それ以外の型は無変更です。

// フレームワーク束ね型です。node = 描画スロット(renderCell 等)の戻り値、style = インライン style。
export type GridFrameworkTypes = { node: unknown; style: object };

// 追加: row identity 用の key 型です。
export type GridRowKey = string | number;

// 追加(DS-3-0): 行モデルのシーム契約です。
//   本体は order(Int32Array)を直接触る代わりに、この 4 メソッド越しに行を引きます。
//   - clientSide(既定): 「全件メモリ rows + ビュー順 order」で実装します
//     (getRow = rows[order[i]] / getSourceIndex = order[i] / getRowKey =
//      resolvedRowKeyGetter(rows[order[i]], order[i]) / getRowCount = order.length)。
//   - 将来 serverSide: 「スパースキャッシュ + getRows ブロック取得」で実装します。
//   本体(SpreadsheetGrid / 各 consumer)はどちらのモードかを区別しません。これがシームの目的です。
//   viewIndex は「ビュー位置(フィルター/ソート適用後の表示上の行 index)」で、source index
//   (元 rows の index)とは別空間です。両者の対応付けは getSourceIndex が担います。
//   注記(DS-3-9): clientSide 実装は OOB(viewIndex >= getRowCount())で実行時 undefined を返します
//   (getRow = rows[order[OOB]] / getSourceIndex = order[OOB])。型は T / number のままですが
//   (本 repo は strictNullChecks 無効のため | undefined を付けても型保護が効かず、実態の明文化に
//   留まるため)、consumer 側は !row ガード(getRow)または === undefined 判定(getSourceIndex)で
//   OOB を no-op として吸収します。serverSide 化(DS-4+)でこの境界を再検討します。
export type RowModel<T> = {
  getRowCount: () => number;
  getRow: (viewIndex: number) => T;
  getSourceIndex: (viewIndex: number) => number;
  getRowKey: (viewIndex: number) => GridRowKey;
  // 追加(grouping ②): 行グルーピング有効時のみ定義される任意アクセサです。ビュー行が
  //   グループ行のとき記述子(GridGroupRow)を返し、leaf 行 / OOB では undefined を返します。
  //   グループ行の viewIndex では getRow / getSourceIndex が実行時 undefined になります
  //   (DS-3-9 の OOB と同じ「型は T / number のまま・実行時 undefined」の契約に合流。
  //   既存 consumer の !row ガード / === undefined 判定がそのままグループ行を no-op として
  //   吸収します)。グルーピング無効(clientSide 非グループ / serverSide)では未定義です。
  getGroupRow?: ((viewIndex: number) => GridGroupRow | undefined) | undefined;
  // 追加(label-row ①): ラベル行(見出し / 区切り行)有効時のみ定義される任意アクセサです。ビュー行が
  //   ラベル行のとき記述子(GridLabelRow)を返し、データ行 / OOB では undefined を返します。
  //   ラベル行の viewIndex では getRow / getSourceIndex が実行時 undefined になります(グループ行と
  //   同じ契約 = 既存 consumer の !row ガードがラベル行を no-op として吸収します)。getRowKey は
  //   ラベル行でも定義され、rowKeyGetter(row, sourceIndex) の値を返します。
  getLabelRow?: ((viewIndex: number) => GridLabelRow<T> | undefined) | undefined;
  // 追加(1.9.0 / ツリーデータ): ツリーデータのときだけ定義される任意アクセサです。行はどれも本物の行(getRow / getSourceIndex /
  //   getRowKey は今までどおり)で、木の情報(深さ・子の有無・開閉・きょうだいの中の位置・当たったか・親の集計)だけをここで返します。
  getTreeRow?: ((viewIndex: number) => GridTreeRow | undefined) | undefined;
  // 追加(1.10.0 / 入力行): 入力行(newRow)を出しているときだけ定義されます。入力行は最後のビュー行で、getRow /
  //   getSourceIndex は undefined(ラベル行と同じく、データの行としては数えない)、getRowKey は入力行の行(createRow で作った
  //   行 / 下書き)の rowKeyGetter の値(行が無ければ NEW_ROW_KEY)です。編集の
  //   経路(エディタ・印字キー・チェックボックス・Delete・貼り付け)だけがここから下書きの行を読み書きします(core logic/newRow)。
  //   グリッドの内部の口で、利用側が作る行モデルには要りません。
  newRow?: NewRowAccess<T> | undefined;
  // 追加(1.13.0 / 差分の表示 showRemoved): 削除の行(baseline にあって今は無い行)を表示に差し込んでいるときだけ定義されます。
  //   削除の行は getRow / getSourceIndex が undefined、getLabelRow が記述子(ラベル行と同じく読み飛ばす)、ここが baseline の行
  //   (描画が取り消し線で出す)。グリッドの内部の口で、利用側が作る行モデルには要りません。
  getRemovedRow?: ((viewIndex: number) => T | undefined) | undefined;
  // 追加(1.15.0 / ページ送り): ページ送りで今のページだけに区切った行モデルのときだけ定義されます。このページの先頭の行の、区切る前の
  //   行モデルでの番号(全ページの通し番号)。グリッドの中はページの中の番号(viewIndex)で動き、公開の座標(renderCell の ctx の
  //   rowIndex・ハンドル・通知・aria-rowindex・行番号)はこれを足して出します(logic/pagination の toAbsoluteRow)。グリッドの内部の口で、
  //   利用側が作る行モデルには要りません。
  pageStart?: number | undefined;
  // 追加(1.15.0 のレビュー): ページ送りで、このページの後にまだページがあるとき true。貼り付けで末尾へ行を足すのは最後のページだけ
  //   (途中のページの下端から先は次のページの行なので、足さずにページの中で止めます)。グリッドの内部の口です。
  pageHasMore?: boolean | undefined;
};

// 追加(1.10.0 / 入力行): 入力行の下書きを読み書きする口(内部。core engine/newRowController が作る)。
export type NewRowAccess<T> = {
  // 入力行のビュー行の番号(= データの行の数)。
  readonly index: number;
  // 今の下書き(無ければ createRow で作った行、それも無ければ undefined)。createRow は呼びません。
  peekRow: () => T | undefined;
  // 編集に使う行(peekRow。無ければ createRow で作る = 1 回だけ)。作れなければ undefined。
  ensureRow: () => T | undefined;
  // 下書きがあるか(入力行のセルに値を書いた)。
  hasDraft: () => boolean;
  // 下書きへ書く(書き込みの規則を通した後の行)。
  writeRow: (next: T) => void;
  // 下書きを行にする(rows の末尾へ足して onRowsChange 1 回)。下書きが無ければ false。
  commit: () => boolean;
  // 入力行から貼り付けて行を足すとき、1 行目に使う行(下書き / 作った行)を取り出して入力行を空に戻します(無ければ undefined)。
  takeRow: () => T | undefined;
  // グリッドが末尾へ行を足した(入力行からの貼り付け)。足した行の数。
  noteAppended: (count: number) => void;
};

// 追加(DS-4 ②): serverSide(SSRM)用のデータ供給契約群です。dataSource 指定時に serverSide
//   モードへ切り替わり、clientSide の四段パイプライン(baseOrder→…→order)をバイパスして、
//   可視窓近傍のブロックだけを getRows で都度取得します(取得範囲を定数に縛りメモリを有界化)。
//   query は getRows へ載せるフィルター/ソート状態の枠で、stage ①(読み取り専用)では空、
//   stage ② でサーバ実行へ配線します。
export type ServerSideQuery = {
  // グローバルフィルター文字列(stage ② で配線)。
  globalText?: string | undefined;
  // 列フィルター記述子(stage ② で配線)。
  columnFilters?: Record<string, ColumnFilterValue> | undefined;
  // ソート状態(stage ② で配線)。
  sort?: GridSortState | undefined;
};

// 追加(DS-4 ②): getRows の引数です。[startIndex, endIndex) は view 空間・end 排他。
//   signal は古いリクエストのキャンセル用です(スクロールで通り過ぎた帯の取得を破棄)。
export type ServerSideGetRowsParams = {
  startIndex: number;
  endIndex: number;
  query: ServerSideQuery;
  signal: AbortSignal;
};

// 追加(DS-4 ②): getRows の戻り値です。totalRowCount はクエリ適用後の総件数で、毎回返す設計に
//   することで stage ② のフィルター件数変動にも縦ジオメトリが追従します(stage ① では不変)。
export type ServerSideGetRowsResult<T> = {
  rows: T[];
  totalRowCount: number;
};

// 追加(DS-4 ②): serverSide データ供給口です。getRows のみ必須で、残りは任意調整です。
//   - initialRowCount: 初回 fetch 前から正しい総高さ/スクロールバーを出したい場合に渡します
//     (未指定時は最初の getRows 結果が返るまで件数 0 = 全面ローディング)。
//   - blockSize: 1 ブロックの行数(既定 100)。1 リクエスト = 数ブロックに収まります。
//   - maxCachedBlocks: クライアント側 LRU 上限(既定 64)。超過分は画面外の古いブロックから退避。
//   ★利用者契約: getRows は渡された [startIndex, endIndex) を尊重し、全件返さないこと
//     (広い範囲を返すとクライアントで全件保持と同義になり SSRM の意義が消えます)。
export type ServerSideDataSource<T> = {
  getRows: (params: ServerSideGetRowsParams) => Promise<ServerSideGetRowsResult<T>>;
  // 追加(SSRM 書き戻し): セル編集の書き戻し口です(任意)。指定するとセル編集(エディタ確定 /
  //   ペースト / Delete クリア / setValue / checkbox)が楽観更新つきでここへ届きます。
  //   resolve = 確定(rows を返せばサーバー確定行をキャッシュへマージ)/ reject = ロールバック
  //   (グリッドが編集前の値へ自動で戻します)。未指定なら SSRM では編集が従来どおり無効です。
  updateRows?: ((
    params: ServerSideUpdateRowsParams<T>,
  ) => Promise<ServerSideUpdateRowsResult<T> | void>) | undefined;
  initialRowCount?: number | undefined;
  blockSize?: number | undefined;
  maxCachedBlocks?: number | undefined;
};

// 追加(SSRM 書き戻し): セル単位の変更内容です(columnKey は GridColumn.key)。
//   previousValue は「直前に表示されていた値」(確定済み or 先行する楽観値)です。
export type ServerSideCellChange = {
  columnKey: string;
  previousValue: unknown;
  newValue: unknown;
};

// 追加(SSRM 書き戻し): updateRows へ渡す行単位の更新記述子です。同一行への複数セル変更
//   (ペースト等)は 1 エントリに集約されます。rowIndex は view 空間(フィルター/ソート適用後)、
//   row は楽観更新後の行、previousRow は更新前の行です。
export type ServerSideRowUpdate<T> = {
  rowKey: GridRowKey;
  rowIndex: number;
  row: T;
  previousRow: T;
  changes: ServerSideCellChange[];
};

// 追加(SSRM 書き戻し): updateRows の引数です。1 回のユーザー操作 = 1 呼び出しに束ねます。
export type ServerSideUpdateRowsParams<T> = {
  updates: ServerSideRowUpdate<T>[];
};

// 追加(SSRM 書き戻し): updateRows の戻り値です。rows を返す場合は updates と同順・同長で
//   「サーバー確定後の行」を返してください(サーバー計算列の反映用にキャッシュへマージされます)。
//   void / rows 省略は「楽観値をそのまま確定」を意味します。
export type ServerSideUpdateRowsResult<T> = {
  rows?: T[] | undefined;
};

// 追加(batch 9): getRows 失敗通知(onServerSideLoadError)のパラメータです。失敗した要求の
//   view 空間レンジ([startIndex, endIndex)・end 排他)を渡します。error は getRows の reject 値
//   そのもの(unknown)で、コールバック第 1 引数に載せます(abort は失敗扱いにしません)。
export type ServerSideLoadErrorParams = {
  startIndex: number;
  endIndex: number;
};

// 追加(SSRM 書き戻し): updateRows 失敗通知(onServerSideWriteError)のパラメータです。
//   updates は失敗した updateRows 呼び出しへ渡した行更新(グリッド側はロールバック済み)です。
//   error は updateRows の reject 値そのもの(unknown)で、コールバック第 1 引数に載せます。
export type ServerSideWriteErrorParams<T> = {
  updates: ServerSideRowUpdate<T>[];
};

// 追加: セル座標を表す基本型です。
export type CellCoord = {
  row: number;
  col: number;
};

// 追加: 範囲選択を表すセル範囲型です。
export type CellRange = {
  start: CellCoord;
  end: CellCoord;
};

// 追加(undo/redo 通知): onUndoRedoStateChange の通知ペイロードです。
export type UndoRedoState = {
  canUndo: boolean;
  canRedo: boolean;
};

// 追加: Grid の選択状態です。初版は cell selection を主対象にします。
export type GridSelection =
  | { type: 'cell'; range: CellRange }
  | { type: 'row'; startRow: number; endRow: number }
  | { type: 'col'; startCol: number; endCol: number }
  | null;

// 追加(行選択): チェックボックス行選択の内部状態です(セル範囲選択 GridSelection とは別レイヤー)。
//   参照性能を落とさないため判定は Set の O(1)、「全選択」は exclude モード(除外集合)で
//   キーを materialize せずに表現します。純ロジックは logic/rowSelection.ts。
//   mode 'include': keys は選択キー集合 / mode 'exclude': keys は除外キー集合(全選択の裏)。
export type RowSelectionState = {
  mode: 'include' | 'exclude';
  keys: ReadonlySet<GridRowKey>;
};

// 追加(行選択): 公開の行選択記述子です(controlled prop rowSelection /
//   onRowSelectionChange / handle でやり取り)。exclude を素直に表現できるため、
//   controlled でも全選択をキー列挙せずに扱えます。
export type RowSelectionModel =
  | { type: 'include'; rowKeys: GridRowKey[] }
  | { type: 'exclude'; rowKeys: GridRowKey[] };

// 追加(行選択): 行選択モードです。'single'=単一 / 'multiple'=複数(既定)。
export type RowSelectionMode = 'single' | 'multiple';

// 追加(行選択): ヘッダ全選択チェックの 3 状態です。
export type SelectAllState = 'none' | 'some' | 'all';

// 追加: フィルター状態です。初版はグローバル + 列単位の最小構成です。
// 変更(記述子化): columnFilters の値型を unknown → ColumnFilterValue(判別共用体)へ閉じました。
//   従来 set / number だけがタグ付き記述子で、text / select / date は生文字列のまま混在していました。
//   全種別を kind 付き記述子へ寄せ、値そのものから種別が一意に決まる(自己記述的)状態にしています。
export type GridFilterState = {
  globalText: string;
  columnFilters: Record<string, ColumnFilterValue>;
};

// 追加: 列単位の UI ソート方向です(null = 未ソート)。列メニューの ✓ 表示などで
//       「この列は今どちらか」を表すために使います(GridSortEntry の direction とは別物)。
export type GridSortDirection = 'asc' | 'desc' | null;

// 追加(MS-1 / マルチソート): ソート 1 件分です。配列内の direction は null を取りません。
export type GridSortEntry = {
  columnKey: string;
  direction: 'asc' | 'desc';
};

// 変更(MS-1 / マルチソート): 単一オブジェクト → エントリ配列にしました。
//   - 配列順 = ソート優先順位(先頭が最優先)
//   - [] = ソートなし
// 単一列ソートは「長さ 1 の配列」で表現します(MS-1 時点では常に長さ 0/1)。
export type GridSortState = GridSortEntry[];

// 追加: select フィルター用の候補型です。
export type GridSelectFilterOption = {
  label: string;
  value: string;
};

// 追加(async-options): set / select / 複合(numberSet / textSet / dateSet)の候補を利用側から非同期に
//   供給するコールバック(グリッド prop getFilterOptions)の引数 / 戻り値です。popover を開くたびに呼ばれ、
//   閉じる / 列切替で signal が abort されます(ライブラリはキャッシュを持たない。必要なら利用側で
//   columnKey + columnFilters をキーに Promise を保持する)。
export type GetFilterOptionsParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  columnKey: string;
  column: GridColumn<T, F>;
  // 開いている列を除いた、他列の有効な列フィルター(Excel と同じく候補を他列の条件で絞るための材料)。
  columnFilters: Record<string, ColumnFilterValue>;
  globalText: string;
  signal: AbortSignal;
};

export type GetFilterOptionsResult = {
  // value は記述子の values にそのまま載る文字列。dateSet 列は 'YYYY-MM-DD'、空白(NULL)は '' を渡す。
  // 変更(1.3.0 / S4-05): readonly の配列も返せます。
  options: readonly GridSelectFilterOption[];
  // 件数上限で打ち切ったら true(popover に「先頭のみ」の注記が出る。反転 = NOT IN で候補外の値も扱える)。
  truncated?: boolean | undefined;
};

// 追加(filter-ext E): フィルター popover が実際に描画する UI 種別です('auto' を含まない
//   「解決済み」の型)。column.filterType が 'auto' のときは開いた時点で本型のいずれかへ
//   解決され(logic/inferFilterType.ts)、以降の popover / 候補収集 / commit 経路は
//   すべて解決済みの値で分岐します。
export type ColumnFilterUiType =
  | 'text'
  | 'textSet'
  | 'number'
  | 'numberSet'
  | 'date'
  | 'dateSet'
  | 'select'
  | 'set'
  | 'custom';

// 追加(filter-ext E): 列定義で指定できるフィルター種別です。'auto' は列の値(と editor 種別)
//   から numberSet / textSet / dateSet を自動判定する opt-in オプションで、判定は
//   「popover を初回に開いた時点」で 1 回だけ行われ、以後その列では固定されます
//   (適用済みフィルター値がある列は、その記述子の kind が優先されます)。
export type ColumnFilterTypeOption = ColumnFilterUiType | 'auto';

// 追加(1.17.0 / 見出しのフィルター欄): headerFilters と列の headerFilter のオプションです。
//   operators: true で欄の左に条件のボタン(含む・等しい・以上 など)を出します(見本の B)。省くと入力欄だけ(見本の A)。
export type GridHeaderFiltersOptions = {
  operators?: boolean | undefined;
};

// 追加(12-A): set フィルター(AG Grid の Set Filter 相当)の列フィルター値です。
//             columnFilters[columnKey] にこのオブジェクトが入っているときだけ
//             set フィルターが「有効」です。全候補が選択された状態は
//             filter/clearColumn で値ごと削除し「フィルターなし」へ正規化します
//             (AG Grid と同じく、全選択 = フィルター非アクティブの扱いです)。
//             values は「表示を許可する値」の配列です(空配列 = 全行非表示)。
//             判定側(logic/filtering.ts)では Set へ変換して O(1) 照合します。
export type SetColumnFilterValue = {
  kind: 'set';
  // 追加(反転set): 既定 'include'(values=選択値)。多数選択時は 'exclude'(values=非選択値のみ)で
  //   巨大配列の生成・複製・dispatch を回避します。mode 省略時は従来どおり include 扱い(後方互換)。
  mode?: 'include' | 'exclude' | undefined;
  values: string[];
};

// 追加(記述子化 / number): number フィルター式の解釈結果です。
//   旧 logic/filtering.ts 内に定義していましたが、ColumnFilterValue union(下記)が
//   number 記述子を内包する都合上、型はこちら(下層の型モジュール)へ移設しました。
//   parse/build の「ロジック」は引き続き logic/filtering.ts 側にあります(本型を import します)。
// 変更(filter-ext A): 演算子セレクト UI 化に伴い '!='(等しくない)と blank / notBlank
//   (空白 / 空白でない)を追加しました。いずれも判別共用体への追加拡張のため、
//   保存済みの旧値(comparison / range のみ)はそのまま読めます(後方互換)。
export type ParsedNumberFilter =
  | {
      mode: 'comparison';
      operator: '>' | '>=' | '<' | '<=' | '=' | '!=';
      value: number;
    }
  | {
      mode: 'range';
      min: number;
      max: number;
    }
  | {
      mode: 'blank';
    }
  | {
      mode: 'notBlank';
    };

// 追加(記述子化 / number): number フィルターのタグ付き記述子です(旧 filtering.ts から移設)。
//   - raw   : ユーザー入力(trim 済み)。再オープン時の draft seed / 現在値表示 /
//             式として解釈不可だった場合の contains フォールバック needle に使います。
//   - parsed: 式の解釈結果。null = 解釈不可(→ raw で contains)。commit 時 1 回だけ parse します
//             (B-2 の Float64 key 最適化はこの parsed に依存するため、形は不変に保ちます)。
export type NumberColumnFilterValue = {
  kind: 'number';
  raw: string;
  parsed: ParsedNumberFilter | null;
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件(filterConditions: 2 の列だけ)。raw は 1 つ目の文のまま。
  second?: ColumnFilterSecond<ParsedNumberFilter> | undefined;
};

// 追加(1.17.0 / 2 つの条件): 1 つの列の 2 つ目の条件のつなぎです('and' = かつ / 'or' = または)。
export type ColumnFilterJoin = 'and' | 'or';

// 追加(1.17.0 / 2 つの条件): 2 つ目の条件です。判定は「(1 つ目 かつ / または 2 つ目) かつ 選んだ値」で、
//   1 つ目があるときだけ効きます(1 つ目が無い記述子の second は読まない)。condition の形は 1 つ目と同じ種類です。
export type ColumnFilterSecond<C> = {
  join: ColumnFilterJoin;
  condition: C;
};

// 追加(記述子化): text / date の部分一致フィルターのタグ付き記述子です。
//   value は trim 済みの検索文字列です(判定側で toLowerCase して contains)。
//   date は今は text と同じ部分一致述語を共有しますが、将来の相対日付(評価時に解決)のため
//   箱(kind)を分けて確保しています。number のように commit 時へ parse を焼くことはしません。
// 変更(1.17.0): text / date にも条件の種類(mode)と 2 つ目の条件を足しました。mode を省くと今までどおり「含む」で、
//   blank / notBlank のときは value を読みません。
export type TextColumnFilterValue = {
  kind: 'text';
  value: string;
  mode?: ParsedTextFilter['mode'] | undefined;
  second?: ColumnFilterSecond<ParsedTextFilter> | undefined;
};

export type DateColumnFilterValue = {
  kind: 'date';
  value: string;
  mode?: ParsedTextFilter['mode'] | undefined;
  second?: ColumnFilterSecond<ParsedTextFilter> | undefined;
};

// 追加(filter-ext B): 「条件 AND 選択」複合フィルター(AG Grid の Multi Filter 相当)の
//   記述子です。1 つの popover に条件(述語)と値(Set 一覧)を縦に並べ、AND で結合します。
//   - condition: 数値条件(ParsedNumberFilter)。null = 条件なし。
//   - set      : Set 選択(形は SetColumnFilterValue と同じ mode + values)。null = 全選択。
//   condition と set が両方 null の状態は保存せず clearColumn へ正規化します(commit 側の責務)。
//   条件を変えても set の選択は破棄されません(候補外の値の選択も保持し、条件を戻せば復活)。
export type NumberSetColumnFilterValue = {
  kind: 'numberSet';
  condition: ParsedNumberFilter | null;
  set: {
    mode?: 'include' | 'exclude' | undefined;
    values: string[];
  } | null;
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件(condition があるときだけ効く)。
  second?: ColumnFilterSecond<ParsedNumberFilter> | undefined;
};

// 追加(filter-ext C): テキスト条件の解釈結果です(ParsedNumberFilter のテキスト版)。
//   value は trim 済み・判定は大文字小文字無視(既存 text フィルターの contains と同じ規則)。
//   Set の検索欄は「候補を選ぶための絞り込み」で述語として残らないため、「含む」等を
//   述語として保持したい場合はこちら(条件欄)を使います(引き継ぎ §3.3)。
export type ParsedTextFilter =
  | {
      mode: 'contains' | 'equals' | 'startsWith' | 'endsWith';
      value: string;
    }
  | {
      mode: 'blank';
    }
  | {
      mode: 'notBlank';
    };

// 追加(filter-ext C): テキスト列の「条件 AND 選択」複合フィルターです(numberSet の
//   テキスト版。構造・正規化・選択保持の規約は NumberSetColumnFilterValue と同一)。
export type TextSetColumnFilterValue = {
  kind: 'textSet';
  condition: ParsedTextFilter | null;
  set: {
    mode?: 'include' | 'exclude' | undefined;
    values: string[];
  } | null;
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件(condition があるときだけ効く)。
  second?: ColumnFilterSecond<ParsedTextFilter> | undefined;
};

// 追加(filter-ext D): 相対日付プリセットです。合意済み仕様: 相対のまま保存し、フィルター
//   評価時に「今日」を基準へ解決します(翌日開くと範囲が追従する)。絶対日付へ固定したい
//   場合は range 等の絶対条件を使います。
export type DateFilterPreset = 'today' | 'thisMonth' | 'last30days';

// 追加(preset-opt): カスタムプリセットの resolve が返す絶対範囲です。両端は含みます。
//   'YYYY-MM-DD' 文字列か Date を受け付け、片側のみなら 以降 / 以前 として評価されます
//   (両方 undefined は「条件なし」)。
export type DateFilterPresetRange = {
  from?: string | Date | undefined;
  to?: string | Date | undefined;
};

// 追加(preset-opt): 列定義で渡すカスタムプリセットです。id が保存値(相対のまま)になり、
//   評価のたびに resolve(now) で絶対範囲へ解決されます(ビルトインと同じ意味論)。
export type CustomDateFilterPreset = {
  id: string;
  label: string;
  resolve: (now: Date) => DateFilterPresetRange;
};

// 追加(preset-opt): GridColumn.dateFilterPresets の要素です
//   (ビルトイン ID の再利用 or カスタム定義)。
export type DateFilterPresetOption = DateFilterPreset | CustomDateFilterPreset;

// 追加(date-input): 日付入力スロット(SpreadsheetGridProps.renderFilterDateInput)の
//   描画コンテキストです。value は 'YYYY-MM-DD' か ''(未入力)。onChange には
//   'YYYY-MM-DD' 文字列のほか Date / null(クリア)/ 表記ゆれ文字列('2026/7/1' 等)を
//   渡せます(内部で正規化。日付として解釈できない値はクリア扱い)。
export type FilterDateInputContext = {
  value: string;
  onChange: (value: string | Date | null) => void;
  // '開始日' / '終了日' / '条件の日付'(既定 UI の aria-label と同じ文言)。
  ariaLabel: string;
  // 範囲の from / to か、単一値かの区別です(プレースホルダ等の出し分けに)。
  slot: 'single' | 'from' | 'to';
  // 対象列のキーです(列ごとに出し分けたい場合に)。
  columnKey: string;
};

// 追加(filter-ext D): 日付条件の解釈結果です。日付は 'YYYY-MM-DD'(ゼロ埋め ISO)へ正規化して
//   保持し、比較は文字列比較で行います(同形式なら辞書順 = 時系列順)。セル値の正規化は
//   logic/dateFilterCondition の toDateKey(解釈不可 = 比較不一致)が担います。
export type ParsedDateFilter =
  | {
      mode: 'range';
      from: string;
      to: string;
    }
  | {
      mode: 'onOrAfter' | 'onOrBefore' | 'equals' | 'notEquals';
      value: string;
    }
  | {
      mode: 'blank';
    }
  | {
      mode: 'notBlank';
    }
  | {
      mode: 'preset';
      // 変更(preset-opt): ビルトイン ID に加えカスタムプリセットの id も保存されるため
      //   string です(ビルトインは resolveDateFilterPreset、カスタムは列定義の resolve が
      //   評価時に解決します。列定義に無い ID は「条件なし」評価)。
      preset: string;
    };

// 追加(filter-ext D): 日付列の「条件 AND 選択」複合フィルターです。set.values は
//   セル生値ではなく **正規化済み日付キー('YYYY-MM-DD'。空白 = '' / 非日付 = 生値)** です
//   (popover の年月日ツリーが日付キー単位で選択するため。判定側もキー変換して照合します)。
export type DateSetColumnFilterValue = {
  kind: 'dateSet';
  condition: ParsedDateFilter | null;
  set: {
    mode?: 'include' | 'exclude' | undefined;
    values: string[];
  } | null;
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件(condition があるときだけ効く)。
  second?: ColumnFilterSecond<ParsedDateFilter> | undefined;
};

// 追加(記述子化): select の完全一致フィルターのタグ付き記述子です。
//   value は選択値そのもの(trim しない)で、判定側で文字列完全一致します。
export type SelectColumnFilterValue = {
  kind: 'select';
  value: string;
};

// 追加(記述子化 / custom): 利用者の column.filterFn が自由形で解釈するためのエスケープハッチです。
//   value は unknown のまま(任意形を保持)。filterFn を持つ列のみで使い、判定側では
//   filterFn が最優先で呼ばれます(filterFn 不在時は String(value) の部分一致へフォールバック)。
//   union 全体は kind で網羅できるため型安全のまま、custom の中身だけが自由という両立になります。
export type CustomColumnFilterValue = {
  kind: 'custom';
  value: unknown;
};

// 追加(記述子化): 列フィルター値の判別共用体です。columnFilters[columnKey] の値はこの形のいずれか。
//   値の kind だけで種別が一意に決まるため、消費側は column.filterType と突き合わせずに
//   switch(value.kind) 一本で判別できます(filterType は popover の表示分岐用にのみ残ります)。
export type ColumnFilterValue =
  | SetColumnFilterValue
  | NumberColumnFilterValue
  | NumberSetColumnFilterValue
  | TextColumnFilterValue
  | TextSetColumnFilterValue
  | DateColumnFilterValue
  | DateSetColumnFilterValue
  | SelectColumnFilterValue
  | CustomColumnFilterValue;

// 追加: セル描画に渡すコンテキストです。
// 追加(context 拡張): rowIndex は「ビュー行 index」(ソート / フィルター適用後の表示位置)で、
//   並べ替えで source と別空間になります。source 行基準の突き合わせ(例: getInvalidCells の
//   結果や外部のエラー行 index 集合との照合)には sourceRowIndex / rowKey を使ってください
//   (sourceRowIndex = 元 rows の index。serverSide では view 順が正準のため viewIndex と同値)。
export type CellRenderContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  row: T;
  rowIndex: number;
  sourceRowIndex: number;
  rowKey: GridRowKey;
  colIndex: number;
  value: unknown;
  column: GridColumn<T, F>;
  isActive: boolean;
  isSelected: boolean;
  isEditing: boolean;
  readOnly: boolean;
  setValue: (value: unknown) => void;
  // 追加(detail ②): 展開行(detailRow prop)有効時のみ定義されます。任意の列の renderCell から
  //   自前のトグル UI を置くための口です(専用トグル列を使わない配置 = T2)。
  //   expandable が false の行では toggle / setExpanded は no-op です。
  detail?: CellDetailContext | undefined;
  // 追加(1.1.0 / 固定行): 固定行(pinnedTopRows / pinnedBottomRows)のセルのときだけ 'top' / 'bottom'。
  //   固定行では rowIndex / sourceRowIndex は帯の中の位置、isActive / isSelected / isEditing は false、readOnly は true、
  //   setValue は何もしません(表示だけ)。
  /** 固定行(`pinnedTopRows` / `pinnedBottomRows`)のセルのときだけ `'top'` / `'bottom'`(本体の行では無い)。 */
  pinned?: GridPinnedRowPosition | undefined;
  // 追加(1.9.0 / ツリーデータ): ツリーデータのときだけ。深さ・子の有無・開閉と、開閉の操作。
  /** ツリーデータ(`treeData`)のときだけ。`{ level, hasChildren, open, aggregate, setOpen }`(`aggregate` は子を持つ行の集計のセル)。 */
  tree?: CellTreeContext | undefined;
};

// 追加(1.1.0 / 固定行): 固定行の帯(上 / 下)。
/** 固定行の帯。`'top'` は `pinnedTopRows`、`'bottom'` は `pinnedBottomRows`。 */
export type GridPinnedRowPosition = 'top' | 'bottom';

// 追加(detail ②): renderCell 側から展開行を操作するためのコンテキストです。
export type CellDetailContext = {
  // この行の展開行が開いているか。
  expanded: boolean;
  // この行が展開可能か(detailRow.isExpandable の判定結果。未指定なら常に true)。
  expandable: boolean;
  toggle: () => void;
  setExpanded: (expanded: boolean) => void;
};

// 追加(detail ②): 展開行(detail)のレンダラーへ渡すコンテキストです。
//   rowIndex はビュー行 index(CellRenderContext と同基準)、sourceRowIndex は元 rows の index。
export type DetailRowRenderContext<T> = {
  row: T;
  rowKey: GridRowKey;
  rowIndex: number;
  sourceRowIndex: number;
  // この展開行を閉じます(パネル内の「閉じる」ボタン等から)。
  collapse: () => void;
};

// 追加(detail ②): 展開行(Master/Detail)の設定です。SpreadsheetGrid の detailRow prop に渡した
//   ときだけ機能が有効になり、未指定なら既存の描画・状態・イベント経路は一切変わりません。
//   展開行は「マスター行の直下に続く全幅の帯」として、行の順序(view index)を変えずに
//   描画されます(行グルーピングとは別機能で、併用もできます。clientSide / serverSide 両対応)。
/**
 * 展開行(Master/Detail)の設定です(`detailRow` prop)。指定したときだけ機能が有効になります。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「展開行(Master/Detail)」節と同じ内容です。
 */
export type DetailRowOptions<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 展開行の中身を描画します。自前のサブグリッド / フォーム / 任意の React 要素を返せます。
  //   帯の内側(カード)に描画され、画面外へスクロールするとアンマウントされます
  //   (再表示時に再マウント。保持したい状態は消費側で rowKey をキーに持ってください)。
  /**
   * 展開行の中身。`ctx = { row, rowKey, rowIndex, sourceRowIndex, collapse }`(`rowIndex` はビュー行
   * index、`collapse()` はその展開行を閉じる)。帯の内側のカード要素(`.ssg-detail-card`、
   * `data-ssg-detail` 属性つき)に描画される。
   */
  render: (ctx: DetailRowRenderContext<T>) => F['node'];
  // 展開行の帯の高さ(px、既定 200)。固定高で、中身が超える場合はカード内でスクロールします。
  /**
   * 帯の高さ(px)。**固定高**で、中身が超えるとカード内でスクロールする(auto 高は非対応)。
   *
   * @defaultValue `200`
   */
  height?: number | undefined;
  // 行ごとに展開可否を決めます(未指定 = 全行展開可)。false の行はトグルが描画されず、
  //   命令的 API / ctx.detail からの展開も no-op です。
  /**
   * 行ごとの展開可否。`false` の行はトグルが描画されず、命令的 API / `ctx.detail.toggle()`
   * からの展開も no-op。
   *
   * @defaultValue 全行展開可
   */
  isExpandable?: ((row: T, ctx: { rowKey: GridRowKey; sourceRowIndex: number }) => boolean) | undefined;
  // 専用トグル列(幅 28px、行ヘッダーの右隣 = 先頭列)を自動挿入するか(既定 true)。
  //   false にした場合は renderCell の ctx.detail.toggle() で任意の列にトグルを置いてください。
  /**
   * 専用トグル列(幅 28px・タイトル無し、行ヘッダーの右隣 = 先頭列。左固定列があるときは左固定側)
   * を自動挿入する。`false` にすると列は挿入されず、任意の列の `renderCell` から
   * `ctx.detail.toggle()` でトグルを自前配置する(下記)。
   *
   * @defaultValue `true`
   */
  showToggleColumn?: boolean | undefined;
  // 帯の内側のカード要素(data-ssg-detail を持つ境界要素)へ追加する className。
  // 変更(slot-props): `{ className, style }` 形(StyleX の stylex.props() 戻り値)も受けます。
  /**
   * カード要素へ追加する class(または `{ className, style }`。`classNames.detailCard`
   * に加えて付与)。
   */
  className?: GridSlotProps<F> | undefined;
};

// ── 追加(label-row ①): ラベル行(見出し / 区切り行)──
//   rows 配列の中で labelRow.isLabelRow(row) が true を返す行を「ラベル行」として扱います。ラベル行は
//   データ行ではなく(行数に数えず、編集 / 選択 / コピー / エクスポートの既定対象外)、置いた位置の
//   見出しとして 3 ペインを跨ぐ 1 本の帯で描画されます。行グルーピング(rowGroup)とは別機能で、
//   集計 / ツリー / 開閉は持ちません(併用不可: rowGroup 有効時はラベル行を非表示にします)。
//   ソート / フィルター時の扱いは LabelRowSortMode を参照(既定 'section' = ラベル行から次のラベル行
//   までを 1 区間とみなし、並べ替えは区間内で行う)。
export type LabelRowSortMode =
  // ラベル行をセクション境界として扱い、並べ替えは各セクションの中だけで行います(境界は動かない)。
  //   フィルターで中身が 0 件になったセクションはラベルごと消えます(keepEmptySections で残せる)。
  | 'section'
  // 全体を並べ替え、ラベル行は「元のセクションの先頭に来るデータ行」の直前に付いて移動します。
  //   中身が 0 件になったセクションのラベルは消えます(keepEmptySections で末尾側にまとめて残せる)。
  | 'follow'
  // ソート / フィルター適用中はラベル行を表示しません(行ドラッグと同じ割り切り)。
  | 'hide';

// ラベル行の公開記述子です(rowModel.getLabelRow が返す型)。
export type GridLabelRow<T> = {
  kind: 'label';
  // ラベル行そのもの(rows 配列の要素)。
  row: T;
  // 元 rows の index です。
  sourceIndex: number;
  // 表示文字列(labelRow.getLabel(row))。
  label: string;
  // このセクション(次のラベル行まで)のデータ行数(フィルター後・表示中の件数)。
  //   serverSide(SSRM)では区間を数えられないため undefined です。
  sectionRowCount: number | undefined;
};

// ラベル行のレンダラー(labelRow.render)へ渡すコンテキストです。rowIndex はビュー行 index
//   (CellRenderContext と同基準)、sourceRowIndex は元 rows の index。
export type LabelRowRenderContext<T> = {
  row: T;
  rowKey: GridRowKey;
  rowIndex: number;
  sourceRowIndex: number;
  // labelRow.getLabel(row) の値です。
  label: string;
  // このセクションのデータ行数(GridLabelRow.sectionRowCount と同じ。SSRM では undefined)。
  sectionRowCount: number | undefined;
};

// ラベル行の設定です。SpreadsheetGrid の labelRow prop に渡したときだけ機能が有効になり、未指定なら
//   既存の描画・状態・イベント経路は一切変わりません。clientSide / serverSide 両対応(serverSide では
//   サーバーがブロック内にラベル行を含めて返し、totalRowCount にも数えます。並べ替えはサーバー責務)。
/**
 * ラベル行(見出し / 区切り行)の設定です(`labelRow` prop)。指定したときだけ機能が有効になります。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「ラベル行(見出し / 区切り行)」節と同じ内容です。
 */
// 変更(段階 2 DU-27): L はラベル行の型です。isLabelRow を型ガード(`(row): row is Section => …`。TypeScript 5.5 以上は
//   `(row) => row.kind === 'label'` も型ガードと推論される)で書くと L が推論され、getLabel / render / height / className /
//   exportText の row がその型になります(どれもラベル行にだけ呼ぶ)。型ガードでなければ L = T(従来どおり)。
export type LabelRowOptions<T, F extends GridFrameworkTypes = GridFrameworkTypes, L extends T = T> = {
  // ラベル行の識別です(必須)。true を返した行をラベル行として扱います。sourceIndex は元 rows の index。
  //   rows / 本関数の参照が変わったときに全行を 1 パス評価するため、純粋・軽量であること。
  /**
   * ラベル行の識別。`rows` / 本関数が変わったときに全行を 1 パス評価するため純粋・軽量であること。
   * 型ガード(`(row): row is Section => …`)で書くと、`getLabel` / `render` / `height` / `className`
   * / `exportText` の `row` がその型になる(下記)。
   */
  isLabelRow: ((row: T, sourceIndex: number) => row is L) | ((row: T, sourceIndex: number) => boolean);
  // 表示文字列です(必須)。既定描画(render 未指定時)/ エクスポート / aria-label に使います。
  /** 表示文字列。既定描画(`render` 未指定時)/ エクスポート / `aria-label` に使う。 */
  getLabel: (row: L) => string;
  // ラベル行の中身を任意の描画ノードで差し替えます(装飾)。未指定なら getLabel の文字列を既定スタイルで
  //   表示します。中身は中央ペインに描画され、横スクロールしてもビューポート左端(左固定ペインの右隣)に
  //   留まります(展開行カードと同じ機構)。
  /**
   * 中身の React 描画(装飾)。
   * `ctx = { row, rowKey, rowIndex, sourceRowIndex, label, sectionRowCount }`(`sectionRowCount`
   * はフィルター後のセクション内データ行数。serverSide では `undefined`)。
   */
  render?: ((ctx: LabelRowRenderContext<L>) => F['node']) | undefined;
  // ラベル行の高さ(px)。未指定は rowHeight(データ行と同じ)。行ごとに変えるときは関数を渡します。
  /**
   * ラベル行の高さ(px)。行ごとに変えるときは関数。
   *
   * @defaultValue `rowHeight`
   */
  height?: number | ((row: L) => number) | undefined;
  // ラベル行の行要素へ追加する className(または { className, style })。classNames.labelRow に加えて付与。
  /** 行要素へ追加する class(または `{ className, style }`)。`classNames.labelRow` に加えて付与。 */
  className?: GridSlotProps<F> | ((row: L) => GridSlotProps<F> | undefined) | undefined;
  // 縦スクロール中、現在のセクションのラベル行を列ヘッダー直下に固定表示します(既定 false)。
  //   次のラベル行が到達すると押し上げられて交代します。
  /**
   * 縦スクロール中、現在セクションのラベル行を列ヘッダー直下に固定する。
   * 次のラベル行が到達すると押し上げられて交代する(clientSide のみ)。キーボード操作 / `scrollToRow`
   * / `scrollToCell` で上の行を見せるときは、固定した見出しの下に置く(裏に隠さない)。
   *
   * @defaultValue `false`
   */
  sticky?: boolean | undefined;
  // ソート / フィルター適用時のラベル行の扱いです(既定 'section')。
  /**
   * ソート / フィルター適用時の扱い(下記)。
   *
   * @defaultValue `'section'`
   */
  sortMode?: LabelRowSortMode | undefined;
  // フィルターで中身が 0 件になったセクションのラベル行を残すか(既定 false)。
  /**
   * フィルターで中身が 0 件になったセクションのラベル行を残す。
   *
   * @defaultValue `false`
   */
  keepEmptySections?: boolean | undefined;
  // エクスポート(includeLabelRows: true)時のラベル行の出力値です。文字列なら先頭列に置き他列は空、
  //   配列なら列順(エクスポート列の並び)にそのまま並べます。未指定は getLabel(row) を先頭列へ。
  /**
   * エクスポート(`includeLabelRows: true`)時の出力値。文字列は先頭列(他列は空)、
   * 配列は列順にそのまま。
   *
   * @defaultValue `getLabel` を先頭列へ
   */
  exportText?: ((row: L) => string | ReadonlyArray<string | number | null | undefined>) | undefined;
};

// 追加(合計行 3A): 合計行(totalRow)のセルの種別です。組み込み集計名、'custom'(aggFunc が関数)、
//   'value'(totalRow.values で渡した値)のいずれかです。
export type TotalRowCellKind = GridAggFuncName | 'custom' | 'value';

// 追加(合計行 3A): totalRow.renderCell へ渡すコンテキストです。
export type TotalRowCellContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  column: GridColumn<T, F>;
  // 集計値(または values で渡した値)。数値対象が 0 件の sum / avg / min / max は undefined。
  value: unknown;
  kind: TotalRowCellKind;
  // 既定の表示文字列(valueFormatter 適用済み。count は件数のまま)。
  text: string;
  // 値の前に出す小さな見出し(平均 / 最小 / 最大 / 個数)。合計・カスタム・values の値は undefined。
  caption: string | undefined;
};

// 追加(合計行 3A): 合計行の設定です(totalRow prop にオブジェクトで渡したとき)。true は既定値だけで有効化します。
//   列ごとの集計は GridColumn.aggFunc(行グルーピングと共通)で決め、フィルター後のデータ行(ラベル行は除く。
//   グルーピング中は折りたたまれた行も含む)で計算します。serverSide では計算せず values の値だけを出します。
/**
 * 合計行の設定です(`totalRow` prop)。`true` を渡すと既定値だけで有効になります。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「合計行」節と同じ内容です。
 */
export type TotalRowOptions<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 先頭列(行ドラッグ / 展開トグルの合成列を除く)に出す見出しです。先頭列に値があるときは行番号の欄へ出します。
  /**
   * 見出し。行ドラッグ /
   * 展開トグルの合成列を除いた先頭列に出す(その列に値があるときは行番号の欄へ)。
   *
   * @defaultValue `localeText` の `totalRowLabel`(`'合計'`)
   */
  label?: string | undefined;
  // 列 key → 表示する値です。指定した列は計算せずこの値を出します(serverSide はこれだけ)。
  /**
   * 列 key → 表示する値。指定した列は計算せずこの値を出す(`aggFunc` より優先。serverSide
   * はこれだけ)。
   */
  values?: Readonly<Record<string, unknown>> | undefined;
  // 値のあるセルの中身を差し替えます(既定は caption + text)。
  /**
   * 値のあるセルの中身を差し替える。`ctx = { column, value, kind, text, caption }`(`kind` は
   * `'sum' | 'avg' | 'min' | 'max' | 'count' | 'custom' | 'value'`、`text` は既定の表示文字列、
   * `caption` は種類の見出し)。
   */
  renderCell?: ((ctx: TotalRowCellContext<T, F>) => F['node']) | undefined;
  // 合計行の高さ(px)。未指定は rowHeight。
  /**
   * 合計行の高さ(px)。
   *
   * @defaultValue `rowHeight`
   */
  height?: number | undefined;
  // 合計行の行要素へ追加する className(または { className, style })。classNames.totalRow に加えて付与。
  /** 行要素へ追加する class(または `{ className, style }`)。`classNames.totalRow` に加えて付与。 */
  className?: GridSlotProps<F> | undefined;
};

// 追加(フィルハンドル 1A): フィルハンドルで埋める向きです。
export type GridFillDirection = 'down' | 'up' | 'right' | 'left';

// 追加(フィルハンドル 1A): 埋め方です。'series' = 連続データ(1, 2, 3 … / 日付 / 曜日 / 末尾の数)、
//   'copy' = セルのコピー(元の値を周期で繰り返す)。
export type GridFillKind = 'series' | 'copy';

// 追加(フィルハンドル 1A): fillHandle.getFillValue へ渡すパラメータです(埋めるセル 1 つぶん)。
export type GridFillValueParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 埋めるセルの列。
  /** 埋めるセルの列。 */
  column: GridColumn<T, F>;
  // 埋めるセルの行(書き込み前)。
  /** 埋めるセルの行(書き込み前)。 */
  row: T;
  // 埋めるセルのビュー行 index。
  /** 埋めるセルのビュー行 index。 */
  rowIndex: number;
  // 元の値(埋める向きの順 = 最後の要素が埋めるセルに一番近い)。
  /**
   * 元の値。埋める向きの順で、最後の要素が埋めるセルに一番近い(上 / 左へ埋めるときは下 /
   * 右から並ぶ)。
   */
  sourceValues: readonly unknown[];
  // 元の値の直後を 0 とする位置(ラベル行 / グループ行は数えない)。
  /** 元の範囲の直後を 0 とする位置(ラベル行 / グループ行は数えない)。 */
  index: number;
  /** 埋める向き(`'down' | 'up' | 'right' | 'left'`)。 */
  direction: GridFillDirection;
  // この列(上下へ埋めるとき)/ 行(左右へ埋めるとき)の埋め方。
  /** この列(上下へ埋めるとき)/ 行(左右へ埋めるとき)の埋め方(`'series' | 'copy'`)。 */
  kind: GridFillKind;
  // 既定で書く値。
  /** 既定で書く値。 */
  defaultValue: unknown;
};

// 追加(フィルハンドル 1A): フィルハンドルの設定です(fillHandle prop にオブジェクトで渡したとき)。
/**
 * フィルハンドルの設定です(`fillHandle` prop)。`true` を渡すと既定値だけで有効になります。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「フィルハンドル」節と同じ内容です。
 */
export type FillHandleOptions<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 埋めるセルごとに書く値を決めます(返した値をそのまま書く。既定のままにするなら defaultValue を返す)。
  /**
   * 埋めるセルごとに書く値を決める。返した値をそのまま書く(既定のままにするなら
   * `params.defaultValue` を返す)。編集できないセルでは呼ばれない。
   * ドラッグ中のツールチップ(いちばん遠いセルの値)でも呼ぶため、副作用の無い関数にする。返した値も
   * `validate` を通り、reject なら書かない。
   */
  getFillValue?: ((params: GridFillValueParams<T, F>) => unknown) | undefined;
};

// 追加(1.10.0 / Excel のキー): excelShortcuts のキーごとの指定です。オブジェクトで渡すと、書かなかったキーは効く(true)。
//   何も渡さないときは切り取り(cut)だけが効きます。
/**
 * `excelShortcuts` のキーごとの指定。オブジェクトで渡すと、書かなかったキーは効く(`false`
 * を書いたキーだけ外す)。
 */
export type GridExcelShortcutsOptions = {
  /** `Ctrl` / `⌘` + `X` の切り取り。 */
  cut?: boolean | undefined;
  /** `Ctrl` / `⌘` + `D` の下へコピー。 */
  fillDown?: boolean | undefined;
  /** `Ctrl` / `⌘` + `R` の右へコピー。 */
  fillRight?: boolean | undefined;
  /** 編集中の `Ctrl` / `⌘` + `Enter` の一括入力。 */
  fillSelection?: boolean | undefined;
  /** `Ctrl` / `⌘` + `;` の今日の日付。 */
  today?: boolean | undefined;
  /** `Shift` + `Space` の行を選ぶ。 */
  selectRow?: boolean | undefined;
  /** `Ctrl` + `Space` の列を選ぶ。 */
  selectColumn?: boolean | undefined;
};

// 追加(1.10.0 / 入力行): newRow のオブジェクトの指定です。
/** `newRow` のオブジェクトの指定。 */
export type GridNewRowOptions<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /**
   * 空の入力行に出す文字。文字は最初の編集できる列にだけ出し、関数は列ごとに出す
   * (`null` / `undefined` / 空文字の列は出さない)。空文字で出さない。未指定は文言
   * `newRowPlaceholder`(「ここに入力して行を追加」)。
   */
  placeholder?: string | ((column: GridColumn<T, F>) => string | null | undefined) | undefined;
  // 追加(1.10.0 の実アプリの点検 E2-03 / E3-06): 下書きが変わったとき(値を書いた・行にした・捨てた)の通知。
  /**
   * 入力行の下書きが変わったときに呼ぶ(値を書いた = 下書きの行、行にした・捨てた・値を消して
   * 空の入力行に戻った = `null`)。下書きは `getChanges()` に入らないので、下書きだけがあるときにも
   * 保存ボタンを押せるようにする・ページを離れる前に確かめるのに使う。描いた後に呼ぶ。
   */
  onDraftChange?: ((draft: T | null) => void) | undefined;
};

// 追加(row-drag ③): 行ドラッグ並び替え(enableRowDrag)の行ごとの可否判定(isRowDraggable)へ
//   渡すコンテキストです。sourceRowIndex は元 rows の index。
export type RowDragContext = {
  rowKey: GridRowKey;
  sourceRowIndex: number;
};

// 追加(row-drag ③): 行移動の確定通知(onRowMove)のパラメータです。fromIndex / toIndex は
//   元 rows 配列の index(ドラッグは表示順が恒等のときだけ許可されるため view index とも一致)。
//   rows は移動後の新配列で、直前に onRowsChange へ渡したものと同じ参照です。
export type RowMoveParams<T> = {
  rowKey: GridRowKey;
  fromIndex: number;
  toIndex: number;
  rows: T[];
};

// 追加(1.2.0 / 2026-11-09 実アプリの総点検 E-07): 行ドラッグで落とせるかを決める関数(canDropRow)の引数です。
//   fromIndex / toIndex は onRowMove と同じ(元 rows の index。toIndex は動かした後の位置)。rowAbove / rowBelow は
//   落とした後に掴んだ行のすぐ上 / すぐ下に来る行(先頭 / 末尾なら undefined)。rows は動かす前の配列です。
export type RowDropParams<T> = {
  row: T;
  rowKey: GridRowKey;
  fromIndex: number;
  toIndex: number;
  rowAbove: T | undefined;
  rowBelow: T | undefined;
  rows: readonly T[];
};

// 追加(UI CSS移行): 条件付きセル className(GridColumn.cellClassName)の関数版へ渡す
//   コンテキストです。CellRenderContext から setValue を除いた読み取り専用版で、
//   className 算出に副作用(setValue)は不要なため値解決(getCellValue)のみを伴います。
//   rowIndex(view)と sourceRowIndex(source)の違いは CellRenderContext の注記を参照。
export type CellStyleContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  row: T;
  rowIndex: number;
  sourceRowIndex: number;
  rowKey: GridRowKey;
  colIndex: number;
  value: unknown;
  column: GridColumn<T, F>;
  isActive: boolean;
  isSelected: boolean;
  isEditing: boolean;
  readOnly: boolean;
  // 追加(1.1.0 / 固定行): 固定行のセルのときだけ 'top' / 'bottom'(rowIndex / sourceRowIndex は帯の中の位置)。
  /** 固定行(`pinnedTopRows` / `pinnedBottomRows`)のセルのときだけ `'top'` / `'bottom'`。 */
  pinned?: GridPinnedRowPosition | undefined;
  // 追加(1.9.0 の点検 案 A): ツリーデータの行のセルのときだけ。深さ・子の有無・開閉と、子を持つ行の集計のセルか。
  /** ツリーデータ(`treeData`)の行のセルのときだけ。`{ level, hasChildren, open, aggregate }`(`aggregate` は子を持つ行の集計のセル)。 */
  tree?: CellTreeState | undefined;
};

// 追加(audit RD-4): canEditCell の第 5 引数です。第 1 引数 rowIndex はビュー行 index(フィルター / ソート後の
//   表示位置)で、元 rows の index と行キーをここで渡します(CellStyleContext の sourceRowIndex / rowKey と同基準)。
//   serverSide では sourceRowIndex は view index と同値です。貼り付けで末尾に追加される行は、追加後の
//   元 rows の index と rowKeyGetter(row, index) の値(未指定なら index)になります。
/**
 * `canEditCell` の第 5 引数。`sourceRowIndex` は元 `rows` の index(serverSide では view index と同値)、
 * `rowKey` は `rowKeyGetter` の値(未指定なら元 `rows` の index)。
 */
export type CanEditCellContext = {
  sourceRowIndex: number;
  rowKey: GridRowKey;
};

// 追加(proposals ⑤): 条件付き行 className(getRowClassName)の第 3 引数コンテキストです。
//   rowIndex(view)と sourceRowIndex(source)の違いは CellRenderContext の注記を参照
//   (getInvalidCells() の返す sourceRowIndex / rowKey と同一基準)。
//   isSelected はチェックボックス行選択(enableRowSelection)の選択状態です(範囲選択とは別)。
//   注記: グループ行(grouping 有効時)は専用描画のため getRowClassName の対象外です
//   (本コンテキストにグループ行フラグは持ちません)。
export type RowStyleContext<T> = {
  row: T;
  rowIndex: number;
  sourceRowIndex: number;
  rowKey: GridRowKey;
  isSelected: boolean;
  // 追加(1.1.0 / 固定行): 固定行のときだけ 'top' / 'bottom'(rowIndex / sourceRowIndex は帯の中の位置)。
  /** 固定行(`pinnedTopRows` / `pinnedBottomRows`)のときだけ `'top'` / `'bottom'`。 */
  pinned?: GridPinnedRowPosition | undefined;
};

// 追加(11-A): GridBodyRow がセルごとに算出し、renderCellContent へ引き渡す
//             セル状態のスナップショットです。
// 変更理由: 旧実装では renderCellContent(SpreadsheetGrid 側) が uiState から
//           isActive / isSelected / isEditing を毎回判定しており、uiState 依存に
//           よって useCallback の参照が選択操作のたびに変わり、GridBodyRow(memo)
//           を全行で破っていました。判定を行側へ移し、結果だけを渡します。
export type CellRenderState = {
  isActive: boolean;
  isSelected: boolean;
  isEditing: boolean;
  readOnly: boolean;
};

// 追加: ヘッダー描画に渡すコンテキストです。
export type HeaderRenderContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  colIndex: number;
  width: number;
  column: GridColumn<T, F>;
  filterValue?: unknown;
  isFiltered?: boolean | undefined;
};

// ── 追加(1.6.0 / 列見出しの多段化): 列見出しの上に重ねるグループの段(columnGroups prop) ──
//   列定義(columns)はそのまま、列の key でまとめた木を別の prop で渡します(MUI X の columnGroupingModel と同じ形。
//   columns を入れ子にすると columns / onColumnsChange の型が変わるため)。段の数は定義の深さで決まり、開閉や列の表示で
//   変わりません。グループに入らない列・浅いグループの列の見出しは上の段まで縦に伸びます(文字は一番下の段)。
/**
 * 開閉できるグループの、閉じたときに残す列(`collapsible` のオブジェクトの形)。
 */
export type GridColumnGroupCollapsible = {
  /**
   * 閉じても残す列の key(このグループの中の列)。書かなければ、今の並びで先頭の 1 列を残す。残す列がどれも
   * 表示されていないときも先頭の 1 列を残す(グループの見出しを消さない = 開き直せるように)。
   */
  keep?: readonly string[] | undefined;
};

/** グループの見出しの `renderHeader` へ渡る文脈。 */
export type ColumnGroupHeaderRenderContext<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /** 定義のグループ。 */
  group: GridColumnGroup<F>;
  /** 開いているか(開閉できないグループはいつも `true`)。 */
  open: boolean;
  /** 開閉できるグループか(`collapsible`)。 */
  collapsible: boolean;
  /** このグループの見出しのセルの幅(px。固定の境目で分かれたときはその部分の幅)。 */
  width: number;
};

/**
 * 列見出しの上に重ねるグループ(`columnGroups` prop の要素)。各フィールドの説明は JSDoc と同梱の
 * `API_REFERENCE.md` の「列のグループ(多段の列見出し)」節。
 */
export type GridColumnGroup<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /**
   * グループのキー。グループどうしで重ならない文字列(列のキーと同じでもよい)。
   * 開閉の状態(`closedColumnGroups`)・`setColumnGroupOpen`・エクスポートの `columnGroups` で使う。
   */
  key: string;
  /** 見出しに出す名前。 */
  title: string;
  /**
   * 中の列(`columns` の列の `key`)と入れ子のグループ。見出しの並びは `columns` の並びで、`children`
   * の順は使わない。同じ列を 2 つのグループに入れたときと、同じ `key` のグループが 2
   * つあるときは先に書いた方を使う(開発時に警告)。`columns` に無いキーは無視する(開発時に警告)。
   * 中に列が 1 つも無いグループは出さない。
   */
  children: readonly (string | GridColumnGroup<F>)[];
  /**
   * 開閉できるグループにする。見出しに開閉のボタンを出し、閉じると `keep` に書いた列(書かない /
   * どれも表示していないときは、画面の並びで表示している列の先頭。
   * 行のグループ化の間はグループ元の列を除く)だけを見せる。外のグループを閉じたときは、
   * 外のグループの `keep` だけで決める(中のグループの開閉は、開いたときに戻る)。
   * 閉じても隠す列が無いグループ(列が 1 つ / `keep` がすべての列)は、
   * 開閉できないグループと同じに扱う(ボタンを出さない)。
   *
   * @defaultValue `false`
   */
  collapsible?: boolean | GridColumnGroupCollapsible | undefined;
  /**
   * 名前の寄せ。`'left'` は横にスクロールしても名前を見えている所の左に留め、`'right'`
   * は右に留める。`'center'` はグループの幅の真ん中(留めない)。
   *
   * @defaultValue `'left'`
   */
  headerAlign?: 'left' | 'center' | 'right' | undefined;
  /** グループの見出しのセルに足す class。 */
  className?: string | undefined;
  /**
   * 名前の代わりに描くもの。`ctx = { group, open, collapsible, width }`(`group` はこの定義、`width`
   * はそのペインの中のグループの幅)。開閉のボタンと掴み手はグリッドが描く。
   * 中身はセルの幅で切る(はみ出さない。文字の省略(…)は中身の側で)。
   * 中のボタンや入力欄を押しても列は選ばない(列の `renderHeader` と同じ)。
   * 横にスクロールしてグループが画面の外へ出たときと `columnGroups` を変えたときは描き直すので、
   * 中の部品の状態は外に持つ。
   */
  renderHeader?: ((ctx: ColumnGroupHeaderRenderContext<F>) => F['node']) | undefined;
};

/** `onColumnGroupOpenChange` の引数。 */
export type ColumnGroupOpenChangeParams = {
  /** 開閉したグループの key。 */
  groupKey: string;
  /** 開いたら `true`。 */
  open: boolean;
  /** 開閉の後に閉じているグループの key(`GridState.closedColumnGroups` と同じ)。 */
  closedGroups: string[];
};

/** `getExportData({ includeColumnGroups: true })` の段の 1 つのグループ。 */
export type GridExportColumnGroup = {
  key: string;
  title: string;
  /** `columns` の中で最初の列の位置(0 から)。 */
  start: number;
  /** 何列ぶんか(1 以上)。 */
  span: number;
};

/** `getExportData({ includeNotes: true })` のメモの 1 つ(`rows` と `columns` の中の位置。1.18.0 から)。 */
export type GridExportNote = {
  /** 行(`rows` の中の位置。0 から)。 */
  row: number;
  /** 列(`columns` の中の位置。0 から)。 */
  col: number;
  /** メモの文(列の `cellNote` と書いたメモを改行でつないだもの)。 */
  text: string;
};

/** `getExportData({ includeCellSpans: true })` の結合の 1 つ(`rows` と `columns` の中の位置)。 */
export type GridExportCellSpan = {
  /** 結合の左上の行(`rows` の中の位置。0 から)。 */
  row: number;
  /** 結合の左上の列(`columns` の中の位置。0 から)。 */
  col: number;
  /** 何行ぶんか(1 以上)。 */
  rowSpan: number;
  /** 何列ぶんか(1 以上)。 */
  colSpan: number;
};

// 追加(10-A): AG Grid 互換の列固定方向型です。
//             'left' = 左固定、'right' = 右固定、undefined = 固定なし（中央スクロール）。
export type GridColumnPinned = 'left' | 'right';

// 追加(③): セル表示値の整形関数の契約です(UI 表示のみ)。組み込みは logic/valueFormatters.ts に集約し、
//   利用側も同じ契約で自作できます(将来パターン追加=ファクタ追加 + バレル公開で拡張)。
// 変更(dogfood DF-06): row は T | undefined です。グループ行の集計値と合計行の値を整形するときは行が無いので
//   undefined が渡ります(これまで型は T で、型のとおり row.x を読むとグループ行・合計行でグリッドごと落ちていた)。
//   AG Grid の ValueFormatterParams.data と同じ扱いです。
export type CellValueFormatterParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  value: unknown;
  row: T | undefined;
  column: GridColumn<T, F>;
};
export type CellValueFormatter<T, F extends GridFrameworkTypes = GridFrameworkTypes> = (params: CellValueFormatterParams<T, F>) => string;

// 追加(editor 基盤): editor 確定後の移動方向です(Enter=down / Tab=right / Shift+Tab=left)。
//   CellEditorLayer.tsx から移設しました(エディタ種別 API の公開型化に伴い model へ集約)。
// 変更(enter-move ②): 'up' を追加しました(editorEnterMove='up' の確定移動用。
//   custom エディタの ctx.commit からも指定できます)。
export type EditorCommitDirection = 'down' | 'up' | 'right' | 'left';

// 追加(enter-move ②): 組み込みエディタの Enter 確定後にアクティブセルをどこへ移すかです
//   (Excel の「Enter キーを押したら、セルを移動する(方向)」相当)。'none' は移動せず
//   その場に留まります。Tab / Shift+Tab(右 / 左)には影響しません。
export type EditorEnterMove = 'down' | 'up' | 'right' | 'left' | 'none';

// 追加(段階 2 DU-14): 複数行の text エディタ(editor: { type: 'text', multiline: true })の Enter の動きです。
export type GridTextEditorEnterKey = 'commit' | 'newline';

// 追加(editor: select): select エディタの候補型です。select / set フィルターの候補
//   (GridSelectFilterOption)と共有し、同じ配列を filterOptions と使い回せます。
// 変更(1.7.0 / 検索できる選択エディタ): 補足(description)・読み(searchText)・付属の値(data)を足しました。どれも省略でき、
//   足した候補もフィルターの候補(GridSelectFilterOption)としてそのまま渡せます(余分な項目は読まない)。
export type GridSelectEditorOption = GridSelectFilterOption & {
  /**
   * 検索できる選択エディタ(`search`)の一覧で、名前の右に薄く出す補足(コードなど。1.7.0 から)。検索の対象にもなる。
   */
  description?: string | undefined;
  /**
   * 表示しないが検索の対象にする文字(読みがな・別名など。1.7.0 から)。`search` の列で、打った文字がこれに含まれる
   * 候補も出る。
   */
  searchText?: string | undefined;
  /**
   * 候補に添える付属の値(単価など。1.7.0 から)。グリッドは読まず、`fillRow` の `option.data` でそのまま受け取れる。
   */
  data?: unknown;
};

// 追加(1.7.0 / 検索できる選択エディタ): select エディタの loadOptions(候補をサーバーなどから取る)へ渡す引数です。開いたときに
//   1 回(打ち始めの文字か空)、その後は打つたびに約 200ms 待ってから呼ばれ、前の要求は signal で中断されます。
export type GridSelectLoadOptionsParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 入力欄の文字(開いたときは打ち始めの文字か '')。前後の空白は外してあります。
  query: string;
  // 編集している行と、その行のキー・列。
  row: T;
  rowKey: GridRowKey;
  column: GridColumn<T, F>;
  // 打ち直した / エディタを閉じたときに中断されます(古い応答はグリッドが捨てる)。
  signal: AbortSignal;
};

// 追加(1.7.0 / 検索できる選択エディタ): select エディタの fillRow へ渡す文脈です(選ぶ前の行と、その行のキー)。
export type GridSelectFillRowContext<T> = {
  row: T;
  rowKey: GridRowKey;
};

// 追加(editor 基盤): 列のセルエディタ種別です(判別キーは type。ColumnFilterValue の kind と
//   同じ判別共用体の流儀で、種別ごとの付随オプションを型で強制します)。未指定は text と同じ
//   既定エディタです。種別は段階的に追加します(date / checkbox / custom は後続)。
export type GridColumnEditor<T, F extends GridFrameworkTypes = GridFrameworkTypes> =
  | {
      type: 'text';
      // 追加(段階 2 DU-14): 改行を含む値を編集する複数行の入力欄(textarea。中身に合わせて下へ伸び、表の見える範囲を
      //   超える分は入力欄の中でスクロール)。1 行の入力欄は改行を消すので、改行を含む値の列はこれを使います。
      multiline?: boolean | undefined;
      // 追加(段階 2 DU-14): multiline のときの Enter。'commit'(既定。Excel と同じ: Enter で確定、Alt+Enter と
      //   Ctrl / ⌘+Enter で改行)/ 'newline'(Enter で改行、Ctrl / ⌘+Enter で確定。メモ帳やチャットに近い)。
      enterKey?: GridTextEditorEnterKey | undefined;
    }
  | {
      // 数値エディタ(<input type="number">)。min / max / step はネイティブ属性へ反映します。
      //   既定パーサ: '' → null / 数値文字列 → number / 非数値 → 生文字列のまま
      //   (parseClipboardValue 明示指定が常に優先。logic/editorValues.ts 参照)。
      //   変更(全角数値): 全角の数字・符号・小数点と 3 桁区切りも数値として読み、空白だけは null。
      //   変更(数値の検査): min / max と integer(整数だけ)は値の検査にも使います(validate の後に評価。
      //   validationMode に従い mark / reject。空は通す。logic/validation.ts の getInvalidMessage)。
      type: 'number';
      min?: number | undefined;
      max?: number | undefined;
      step?: number | undefined;
      integer?: boolean | undefined;
      // 追加(1.2.0 / 2026-11-09 実アプリの総点検 A-07): true で、数値として読めない値に印を付けます(min / max / integer が
      //   あれば書かなくても同じ検査をする)。
      /**
       * `true` で、数値として読めない値(「¥12,000」「十二」など)に「数値で入力してください」の印を付ける(`'reject'` の列では
       * 書かない。1.2.0 から)。`min` / `max` / `integer` があれば書かなくても同じ検査をする。空は通す。
       *
       * @defaultValue `false`
       */
      strict?: boolean | undefined;
    }
  | {
      // select エディタ(候補ドロップダウン)。候補は静的配列 or 行依存の動的関数で指定します
      //   (動的関数はレンダー中に呼ばれるため純粋であること)。確定値は option.value(string)を
      //   列パーサへ流します(候補は「許可される値」なので rows からの自動収集はしません)。
      // 変更(1.3.0 / S4-05): readonly の配列(`as const` など)も渡せます(filterOptions とそろえる)。
      type: 'select';
      options:
        | readonly GridSelectEditorOption[]
        | ((row: T) => readonly GridSelectEditorOption[]);
      // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08): クリップボードとのやり取りの文字です。'value'(既定)は値のまま、
      //   'label' はコピー / CSV / getExportData の text を候補の label にし、貼り付けた文字が label なら value へ読み替えます
      //   (value はそのまま通す。どちらでもない文字は生のまま)。列の formatClipboardValue / parseClipboardValue があれば
      //   そちらが勝ちます(logic/selectLabels.ts)。
      /**
       * クリップボードとのやり取りの文字(1.1.0 から)。`'value'`(既定)は値のまま。`'label'` はコピー / CSV / TSV /
       * `getExportData` の `text` を候補の label にし、貼り付けた文字が label ならその value へ読み替える(value はそのまま、
       * どちらでもない文字は生のまま)。列の `formatClipboardValue` / `parseClipboardValue` があればそちらが勝つ。
       *
       * @defaultValue `'value'`
       */
      clipboard?: 'value' | 'label' | undefined;
      // 追加(1.7.0 / 検索できる選択エディタ): logic/selectSearch.ts(探し方と並び)・controllers/searchSelectEditorController.ts
      //   (状態とキー・loadOptions)・logic/selectFillRow.ts(fillRow)。
      /**
       * `true` で、セルの入力欄に打った文字で候補を絞り込む(1.7.0 から)。探し方は部分一致で、`label` / `description` /
       * `searchText` / `value` を見る(全角と半角、大文字と小文字、ひらがなとカタカナ、空白は区別しない)。先頭が一致する候補が
       * 上、途中が一致する候補がその下。`loadOptions` か `allowFreeText` を書けば省略しても検索になる(`false` を書けば止まる)。
       * `/lite` では `selectSearch` の機能が要る(無ければ今までの select のまま)。
       *
       * @defaultValue `false`
       */
      search?: boolean | undefined;
      /**
       * `true` で、候補に無い文字も入れられる(1.7.0 から)。`Enter` / `Tab` / フォーカスが外れたときに、ハイライトした候補が
       * 無ければ打った文字を列のパーサへ通して書く(打った文字が候補の `label` と同じならその候補を選んだのと同じ)。
       *
       * @defaultValue `false`
       */
      allowFreeText?: boolean | undefined;
      /**
       * 候補をサーバーなどから取る(1.7.0 から)。開いたときに 1 回、その後は打つたびに約 200ms 待ってから
       * `{ query, row, rowKey, column, signal }` で呼ぶ(前の要求は `signal` で中断し、古い応答は捨てる。キャッシュはしない)。
       * あるとき一覧はこの結果で、`options` は今の値の名前を引くため(と `clipboard: 'label'`)にだけ使う(空の配列でよい)。
       */
      loadOptions?:
        | ((params: GridSelectLoadOptionsParams<T, F>) => Promise<readonly GridSelectEditorOption[]>)
        | undefined;
      /**
       * 候補を選んだとき、ほかの項目も同じ 1 回の編集で書く(1.7.0 から)。返した項目を行へそのまま重ねる(列の `setValue` は
       * 通さない。この列の項目は選んだ値が勝つ)。`onRowsChange` は 1 回(serverSide は `updateRows` 1 回)・元に戻すも 1 回。
       * 読み取り専用の列の項目も書く。`validationMode: 'reject'` の列で通らない値の項目は書かない。値が変わらない確定・
       * 候補の名前と違う打った文字の確定(`allowFreeText`。名前と同じ文字は候補を選んだのと同じで呼ぶ)・貼り付け・フィルでは
       * 呼ばない。検索の無い select の列でも使える。
       */
      fillRow?: ((option: GridSelectEditorOption, context: GridSelectFillRowContext<T>) => Partial<T>) | undefined;
      // 追加(1.11.0 / 複数選択): 値は候補の value の配列(logic/multiSelect.ts)。エディタは multiSelect の機能
      //   (controllers/multiSelectEditorController.ts)、セルはチップ。allowFreeText と fillRow はこの版では使えない(開発時に警告)。
      /**
       * `true` で、候補をいくつでも選べる(1.11.0 から)。値は候補の `value` の配列(`string[]`。何も選んでいなければ `[]`、
       * `null` / `undefined` は `[]` と同じ)で、順番は候補の並びにそろえる。セルは選んだ候補の名前のチップ。エディタは打って
       * 絞り込める一覧で、`Space` で印を付け外し、`Enter` で確定、`Escape` で取り消し(フォーカスが外れたときは確定)。コピー・
       * CSV は値を「、」(英語の表は「, 」。localeText の `multiSelectSeparator`)でつないだ文字、貼り付けは区切りで分けて候補に
       * 当てる。この版では `allowFreeText` と `fillRow` は使えない。`/lite` では `multiSelect` の機能が要る(無ければ文字の入力欄)。
       *
       * @defaultValue `false`
       */
      multiple?: boolean | undefined;
    }
  | {
      // 日付エディタ(ネイティブ <input type="date">)。ドラフトは 'YYYY-MM-DD' | ''。
      //   既定パーサ: '' → null / 日付として解釈可能な文字列 → 'YYYY-MM-DD' へ正規化 /
      //   解釈不可 → 生文字列のまま(logic/editorValues.ts の toDateInputValue 参照)。
      type: 'date';
      // 追加(1.2.0 / 2026-11-09 実アプリの総点検 A-07): true で、日付として読めない値に印を付けます(logic/validation.ts)。
      /**
       * `true` で、日付として読めない値(「2026年11月4日」「来週」「2026/2/30」など)に「日付で入力してください」の印を付ける
       * (`'reject'` の列では書かない。1.2.0 から)。日付として数えるのは有効な `Date` と、既定のパーサが読む文字列
       * (`'2026-03-15'` / `'2026/3/15'` など)。空は通す。
       *
       * @defaultValue `false`
       */
      strict?: boolean | undefined;
      // 追加(1.11.0 / 日付のカレンダー): 'calendar' でセルが文字の入力欄になり、下にグリッドの見た目のカレンダーが出ます
      //   (dateTimeEditors の機能。タッチの端末はブラウザの日付の入力欄)。既定 'native' は今までのブラウザの <input type="date">。
      /**
       * 日付の入力欄(1.11.0 から)。`'calendar'` でセルが文字の入力欄になり、下にグリッドの見た目のカレンダーが出る
       * (`12/5`・`1205`・`2026年12月5日` も読む。年が無ければ今年)。タッチが主の端末(`pointer: coarse`)はブラウザの日付の入力欄。
       * `/lite` では `dateTimeEditors` の機能が要る(無ければブラウザの日付の入力欄)。
       *
       * @defaultValue `'native'`(ブラウザの `<input type="date">`)
       */
      picker?: 'native' | 'calendar' | undefined;
    }
  | {
      // 追加(1.11.0 / 時刻のエディタ): 値は 'HH:mm'(24 時間・秒なし)。セルがそのまま文字の入力欄(930・9:30・9・9時30分・全角の
      //   数字を読む)。既定パーサ: 空 → null / 時刻として読める → 'HH:mm' / 読めない → 生の文字のまま(logic/dateTimeValues)。
      /**
       * 時刻のエディタ(1.11.0 から)。値は `'HH:mm'`(24 時間・秒なし)。セルがそのまま文字の入力欄で、`930`・`9:30`・`9時30分`・
       * 全角の数字も読む。`/lite` では `dateTimeEditors` の機能が要る(無ければ文字の入力欄で、確定した文字を既定のパーサが読む)。
       */
      type: 'time';
      /**
       * `↑` / `↓` で動く分と、`picker: 'list'` の一覧の間隔(分)。
       *
       * @defaultValue `15`
       */
      step?: number | undefined;
      /**
       * `'list'` で入力欄の下に時刻の一覧(`step` 分ごと)を出す。
       *
       * @defaultValue 一覧なし(打つだけ)
       */
      picker?: 'list' | undefined;
      /**
       * `true` で、時刻として読めない値に「時刻で入力してください」の印を付ける(`'reject'` の列では書かない)。空は通す。
       *
       * @defaultValue `false`
       */
      strict?: boolean | undefined;
    }
  | {
      // 追加(1.11.0 / 日時のエディタ): 値は 'YYYY-MM-DDTHH:mm'(タイムゾーンなし・秒なし)。セルは文字の入力欄で、下にカレンダー。
      //   既定パーサ: 空 → null / 日時として読める → 'YYYY-MM-DDTHH:mm'(日付だけなら defaultTime)/ 読めない → 生の文字のまま。
      //   セルの表示(valueFormatter が無いとき)とコピーは 'YYYY-MM-DD HH:mm'。
      /**
       * 日時のエディタ(1.11.0 から)。値は `'YYYY-MM-DDTHH:mm'`(タイムゾーンなし・秒なし)、セルとコピーの文字は `'YYYY-MM-DD HH:mm'`。
       * セルが文字の入力欄で、下にカレンダー。`/lite` では `dateTimeEditors` の機能が要る(無ければ文字の入力欄)。
       */
      type: 'datetime';
      /**
       * 日付だけを打った・カレンダーで時刻の無いセルの日を押したときの時刻(`'HH:mm'`)。
       *
       * @defaultValue `'00:00'`
       */
      defaultTime?: string | undefined;
      /**
       * `true` でカレンダーの下に時刻の入力欄を出す(`↑` / `↓` は `step` 分ずつ)。
       *
       * @defaultValue `false`(時刻はセルの入力欄で打つ)
       */
      timeInput?: boolean | undefined;
      /**
       * 時刻の入力欄(`timeInput`)の `↑` / `↓` で動く分。
       *
       * @defaultValue `15`
       */
      step?: number | undefined;
      /**
       * `true` で、日時として読めない値に「日時で入力してください」の印を付ける(`'reject'` の列では書かない)。空は通す。
       *
       * @defaultValue `false`
       */
      strict?: boolean | undefined;
    }
  | {
      // checkbox エディタ(直接トグル方式)。編集セッションを開かず、クリック / Space で即トグル
      //   します(ダブルクリック / Enter / F2 でもエディタは開きません)。renderCell 未指定時は
      //   組み込みのチェックボックスセルを描画します(renderCell 指定時はそちらが優先)。
      //   checked 判定は Object.is(value, checkedValue) のみ、それ以外はすべて unchecked 扱い。
      type: 'checkbox';
      checkedValue?: unknown; // 既定 true
      uncheckedValue?: unknown; // 既定 false
    }
  | {
      // カスタムエディタ。render(ctx) の返り値を編集セルのオーバーレイ内に描画します。
      //   フォーカス管理・キーバインド(Enter / Tab / Esc)は consumer 側の責務で、確定 /
      //   キャンセルは ctx.commit / ctx.cancel を呼びます(組み込みの既定バインドは供給しません)。
      type: 'custom';
      render: (ctx: CellEditorContext<T, F>) => F['node'];
      // 追加(1.2.0 / 2026-11-09 実アプリの総点検 F-06): グリッドの imeDirectInput が有効なとき、この列でも IME の変換を受け、
      //   確定した文字を ctx.initialText に入れて開きます(logic/imeInput の canStartImeEdit)。
      /**
       * グリッドの `imeDirectInput` が有効なとき、この custom エディタの列でも IME の変換を受け、確定した文字を
       * `ctx.initialText` に入れてエディタを開く(英字のキーで打ち始めたときにそのキーが入るのと同じ。1.2.0 から)。
       * 付けなければ 1.1 までと同じく変換を捨てる。エディタは `ctx.initialText` を入力欄の初期値にする。
       *
       * @defaultValue `false`
       */
      imeDirectInput?: boolean | undefined;
    };

// 追加(editor: custom): custom エディタの render へ渡すコンテキストです。
export type CellEditorContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  row: T;
  // ビュー行 index(ソート / フィルター適用後)です。
  rowIndex: number;
  // 追加(context 拡張): source 行 index(元 rows の index)と行キーです。ソート / フィルター
  //   に依らず安定な行参照が要る場合はこちらを使います(CellRenderContext の注記と同じ規則)。
  sourceRowIndex: number;
  rowKey: GridRowKey;
  // 論理列 index(視覚順)です。
  colIndex: number;
  column: GridColumn<T, F>;
  // 編集開始時のセル生値です。
  value: unknown;
  // 印字キー開始時はそのキー 1 文字 / IME で確定して開いたとき(imeDirectInput: true の custom エディタ。1.2.0 から)は確定した
  //   文字(何文字でも)/ それ以外は String(value ?? '') です。
  initialText: string;
  align?: 'left' | 'center' | 'right' | undefined;
  // 確定します。string は列パーサ(parseClipboardValue ?? editor 既定)を通し、非 string は
  //   ドメイン値としてそのまま書き込みます(パースのバイパス)。返り値で reject 列の検証結果
  //   (rejected)を受け取れます(無視しても安全 — その場合は編集継続になるだけです)。
  commit: (
    value: unknown,
    direction?: EditorCommitDirection,
  ) => EditorCommitResult;
  cancel: () => void;
};

// 追加(validation): セル編集バリデーションの動作モードです。
//   'mark'(既定): 検証 NG でも値は書き込み、セルに invalid 表示 + メッセージツールチップを出します
//     (ペースト / クリア / 初期データ / undo 復元後も rows と常に整合する表示時導出)。
//   'reject': 検証 NG の書き込み自体を拒否します(エディタ commit は確定拒否・編集継続、
//     ペースト / クリアは該当セルのみスキップ、renderCell setValue / checkbox トグルは no-op)。
export type GridValidationMode = 'mark' | 'reject';

// 追加(validation): validate へ渡す検証コンテキストです。row は書き込み前の行です
//   (ビュー index はソート / フィルターで不安定なため渡しません)。
export type CellValidationContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  value: unknown;
  row: T;
  column: GridColumn<T, F>;
};

// 追加(validation): validate の返り値です。true = 有効 / false = 無効(既定メッセージ)/
//   string・{ message } = 無効 + メッセージ。
export type CellValidationResult = boolean | string | { message: string };

// 追加(validation): getInvalidCells が返す invalid セルの記述子です(source 行基準)。
export type GridInvalidCell = {
  rowKey: GridRowKey;
  sourceRowIndex: number;
  columnKey: string;
  message: string;
};

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-14): 命令的 API の applyRows のオプション。
/** `applyRows` のオプション。 */
export type GridApplyRowsOptions = {
  /**
   * `false` で「元に戻す」の履歴に積まず、今の履歴も消さない(株価のような外からのライブの更新)。元に戻す / やり直すは、
   * その後の外からの更新を残したまま、グリッドでの編集だけを取り消す / やり直す(行は `rowKeyGetter` で対応づける)。既定 `true`。
   */
  undoable?: boolean | undefined;
  /**
   * `true` で、渡した行を保存済みの値(サーバーの今の値)として取り込む(変更の追跡 `trackChanges`。1.8.0 から)。保存の応答の行や
   * ほかの人の更新を渡す。未保存のセルは、今の値が渡した値と同じなら保存済みになって印が消え、違えば今の値を残して(渡した
   * 行に重ねて)渡した値を保存済みの値にする(取り消すと渡した値へ戻る)。未保存でないセルは渡した値になる。元に戻すの履歴には
   * 積まない(`undoable: false` と同じ)。`trackChanges` が効いていないときは `undoable: false` と同じ。
   */
  asSaved?: boolean | undefined;
};

// 追加(1.14.0 / エージェントの道具): 命令的 API の setCellValues に渡す 1 セルぶんの書き込みです(行のキー × 列のキー)。
/** `setCellValues` に渡す 1 セルぶんの書き込み。 */
export type GridCellValueEdit = {
  /** 書く行のキー(`rowKeyGetter` の値。無いときは元の `rows` の位置)。 */
  rowKey: GridRowKey;
  /** 書く列のキー。 */
  columnKey: string;
  /**
   * 書く値。文字列は貼り付けと同じく列のパーサで読む(select の列は候補の値か名前、数の列は数の表記)。`null` は値を消す
   * (`Delete` と同じ)。文字列でない値は、組み込みのエディタの列では打った文字として読む(数・真偽は文字にして列のパーサへ。
   * 配列は複数選択の列では値の並び、ほかの列では区切りでつないだ文字)。ただし数の列の有限の数と、`Date` などの
   * オブジェクトはそのまま。`custom` エディタの列はそのまま書く(`ctx.commit` と同じ)。
   */
  value: unknown;
};

// 追加(1.14.0): setCellValues で書かなかったセルの理由です。
/**
 * `setCellValues` で書かなかった理由。`notShown` = 今の表示に無い行(無いキー・絞り込みで外れた・閉じた親やグループの中・
 * serverSide で未ロード)、`noColumn` = 表示していない列(無いキー・隠した列)、`readOnly` = 編集できないセル(`readOnly` /
 * `editable: false` / `canEditCell` / 計算列 / `onRowsChange` が無い)、`notOption` = select の列で候補に無い値
 * (`allowFreeText` の列は書く)、`invalid` = 入力の検査(`validationMode: 'reject'`)で断られた値、`unchanged` = 今と同じ値。
 */
export type GridCellValueSkipReason = 'notShown' | 'noColumn' | 'readOnly' | 'notOption' | 'invalid' | 'unchanged';

/** `setCellValues` で書かなかったセル 1 つ。`message` は `invalid` のときの検査のメッセージ。 */
export type GridCellValueSkip = {
  rowKey: GridRowKey;
  columnKey: string;
  reason: GridCellValueSkipReason;
  message?: string | undefined;
};

/** `setCellValues` で書いたが、入力の検査(`validationMode: 'mark'`)に掛かったセル 1 つ(画面ではセルに印)。 */
export type GridCellValueMarked = {
  rowKey: GridRowKey;
  columnKey: string;
  message: string;
};

/** `setCellValues` の 2 つ目の引数。`dryRun: true` は書かずに、書くセルの数・書かないセルと理由・印の付くセルだけを返す(確認の前に)。 */
export type GridSetCellValuesOptions = {
  dryRun?: boolean | undefined;
};

/**
 * `setCellValues` の結果。`written` は書いたセルの数、`skipped` は書かなかったセルと理由、`marked` は書いたセルのうち入力の検査
 * (`validationMode: 'mark'`)に掛かったセルとメッセージ。`saved` は serverSide でサーバーへ書き戻したときだけあり、書き戻しの
 * 決着で解決する(`true` = 保存できた、`false` = 失敗して表の値を元に戻した)。
 */
export type GridSetCellValuesResult = {
  written: number;
  skipped: GridCellValueSkip[];
  marked: GridCellValueMarked[];
  saved?: Promise<boolean> | undefined;
};

// 追加(1.14.0): getRowCounts の結果です(下部バーの「行 3 / 12」と同じ数)。
/**
 * `getRowCounts` の結果。`shown` は今の表示のデータの行の数(絞り込みの後。グループ行・ラベル行・入力行は数えない。
 * ツリーデータは当たった行の数)、`total` はすべてのデータの行の数(ラベル行は数えない。serverSide はサーバーが返した件数 =
 * `shown` と同じ)。`loading` は serverSide でサーバーから読んでいる間(条件を変えて取り直すのを待つ間を含む)`true` で、
 * その間の件数は前の条件のもの。clientSide はいつも `false`。
 */
export type GridRowCounts = { shown: number; total: number; loading: boolean };

// 追加(1.8.0 / 変更の追跡): 未保存の変更の件数(onChangesChange の引数)と、getChanges() の結果です。
/** 未保存の変更の件数(`onChangesChange` の引数)。`rowCount` は未保存のセルがある行の数、`cellCount` はセルの数。 */
export type GridChangesSummary = {
  rowCount: number;
  cellCount: number;
  // 追加(1.10.0 / trackChanges={{ rows: true }}): 足した行と消した行の数(rows: true のときだけ入る。省略可にしてあるのは、
  //   利用側が { rowCount: 0, cellCount: 0 } を初期値に書けるように = 1.9 までと同じ形のまま)。
  /** グリッドで足した行の数(`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から。baseline のときは baseline に無い行の数)。 */
  addedCount?: number | undefined;
  /** グリッドで消した行の数(`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から。baseline のときは baseline にあって今は無い行の数)。 */
  removedCount?: number | undefined;
};

// 追加(1.10.0 / trackChanges={{ rows: true }}): 足した行と消した行(getChanges() の added / removed の 1 行)。
/** `getChanges()` の `added` の 1 行。`row` は今の行(足した後に直した値も含む)。 */
export type GridAddedRow<T> = {
  rowKey: GridRowKey;
  row: T;
};

/** `getChanges()` の `removed` の 1 行。`row` は消す前の保存済みの値の行(未保存のセルは保存済みの値に戻したもの)。 */
export type GridRemovedRow<T> = {
  rowKey: GridRowKey;
  row: T;
};

// 変更(1.13.0): 型引数の既定は never(1.12 までの `const o: GridTrackChangesOptions = { rows: true }` を SpreadsheetGrid<Row> の
//   trackChanges へ渡せるように。unknown だと baseline の readonly unknown[] が readonly Row[] に入らず型エラーになっていた)。
/**
 * 変更の追跡の設定(`trackChanges` のオブジェクトの形。1.10.0 から)。`baseline` を書くときは行の型を渡す
 * (`GridTrackChangesOptions<Row>`。型引数を省いた形では `baseline` を書けない)。
 */
export type GridTrackChangesOptions<T = never> = {
  /** `true` で行の追加と削除も追う(`getChanges()` の `added` / `removed`、件数の `addedCount` / `removedCount`、足した行の印)。 */
  rows?: boolean | undefined;
  // 追加(1.13.0 / 差分の表示): 比べる相手の行。渡すと保存済みの値が baseline の値になり、行の追加と削除もキーの比較で決まる。
  /**
   * 比べる相手の行の配列(1.13.0 から)。行は `rowKeyGetter` のキーで対応させ、今の `rows` にだけある行が「追加」、
   * baseline にだけある行が「削除」、両方にある行は列ごとに値を比べて違うセルが「変更」。保存済みの値が baseline の値になる。
   */
  baseline?: readonly T[] | undefined;
  /** `true` で baseline にあって今は無い行を、表の中の元の場所に取り消し線で出す(表示だけ。1.13.0 から)。 */
  showRemoved?: boolean | undefined;
  /** `true` で変更のある行(変更のセル・追加・削除)だけを出す(1.13.0 から)。 */
  changedOnly?: boolean | undefined;
  /** `true` で変更のセルに前の値も並べて出す(1.13.0 から)。 */
  showOriginal?: boolean | undefined;
};

// 追加(1.13.0 / 範囲の飾り): rangeDecorations の 1 つ。
/**
 * 範囲の飾り(`rangeDecorations` の 1 つ。1.13.0 から)。`rowKeys` と `columnKeys` の掛け合わせの範囲に枠と名札を描く。
 * 見せるだけで、選択・編集・コピー・エクスポートには関わらない。
 */
export type GridRangeDecoration = {
  /** 飾りの目印。同じ `id` の範囲が変わると枠が滑って動く。 */
  id: string;
  /** 範囲の行のキー(`rowKeyGetter` の値)。今の表示の位置に直して描く。 */
  rowKeys: readonly GridRowKey[];
  /** 範囲の列のキー。 */
  columnKeys: readonly string[];
  /** 枠と名札の色(CSS の色)。省けば `--ssg-range-decoration`(既定はアクセント色)。 */
  color?: string | undefined;
  /** 名札の文字。省けば枠だけ。 */
  label?: string | undefined;
  /** 名札の文字の色(CSS の色。1.13.0 から)。省けば `color` を渡した飾りは `color` に合わせて白か濃い紺(`#rgb` / `#rrggbb` / `rgb()` のとき。ほかの書き方は白)、`color` も無ければ `--ssg-range-decoration-contrast`。 */
  labelColor?: string | undefined;
  /** `true` で範囲を薄く塗る。 */
  fill?: boolean | undefined;
  /** 枠の線。既定 `'solid'`。 */
  lineStyle?: 'solid' | 'dashed' | undefined;
};

/**
 * `getChanges()` の 1 行。`row` は今の行、`original` は保存済みの値の行(今の行の未保存の列だけを保存済みの値にした
 * もの。列の `setValue` を通す)、`columnKeys` は未保存の列のキー(`columns` の順)。
 */
export type GridChangedRow<T> = {
  rowKey: GridRowKey;
  row: T;
  original: T;
  columnKeys: string[];
};

/** `getChanges()` の結果。`rows` は `rows` の並び(元のデータの順)。 */
export type GridChanges<T> = {
  rows: GridChangedRow<T>[];
  rowCount: number;
  cellCount: number;
  // 追加(1.10.0): trackChanges={{ rows: true }} のときだけ入る(省略可 = 利用側が結果を組み立てる形を壊さない)。
  /** グリッドで足した行(`rows` の並び。`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から。baseline のときは baseline に無い行)。 */
  added?: GridAddedRow<T>[] | undefined;
  /** グリッドで消した行(消した順。`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から。baseline のときは baseline にあって今は無い行 = baseline の並び)。 */
  removed?: GridRemovedRow<T>[] | undefined;
  /** `added` の数(`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から)。 */
  addedCount?: number | undefined;
  /** `removed` の数(`trackChanges={{ rows: true }}` と `trackChanges={{ baseline }}` のときだけ入る。1.10.0 から)。 */
  removedCount?: number | undefined;
};

// 追加(1.8.0 の実アプリの点検 C2-05 / C3-06): markChangesSaved に渡す「送った内容」。getChanges() の結果のほか、行を絞った
//   一覧(一部の行だけ保存できたとき)や、row をサーバーの今の値にした一覧(その値を保存済みの値にする)も渡せます。
/**
 * `markChangesSaved` に渡す送った内容。`getChanges()` の結果のほか、`rows` を絞った一覧や、`row` をサーバーの値にした一覧も渡せる
 * (件数と `original` は見ない)。
 */
export type GridChangesSavedTarget<T> = {
  rows: readonly { rowKey: GridRowKey; row: T; columnKeys: readonly string[] }[];
  // 追加(1.10.0 / trackChanges={{ rows: true }}): 保存した足した行(送った値。送った後に直した列は未保存のまま残す)と、
  //   保存した消した行。書かなければ行の追加と削除はそのまま(未保存のまま)。
  /** 保存した足した行(`getChanges()` の `added`。1.10.0 から)。送った後に直した列は未保存のセルとして残る。 */
  added?: readonly { rowKey: GridRowKey; row: T }[] | undefined;
  /** 保存した消した行(`getChanges()` の `removed`。1.10.0 から)。 */
  removed?: readonly { rowKey: GridRowKey }[] | undefined;
};

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-09): 貼り付けで書かなかったセル(onPasteSkipped)です。
/**
 * 貼り付けで書かなかったセル(`onPasteSkipped`)。`reason` は `'readOnly'`(編集できないセル = 列の `editable` /
 * `canEditCell`)か `'invalid'`(`validationMode: 'reject'` の列で検査に通らなかった値)。
 */
export type GridPasteSkippedCell<T> = {
  /** 貼り付け先の行(表の末尾に足した行を含む)。 */
  row: T;
  /** 行のキー(`rowKeyGetter`。無ければ `rows` の index)。 */
  rowKey: GridRowKey;
  /** ビュー行 index(フィルター / ソート後の位置。末尾に足した行は足した後の位置)。 */
  rowIndex: number;
  /** 列の key。 */
  columnKey: string;
  /** 表示列の index(合成列を含む画面の並び)。 */
  colIndex: number;
  /** 貼り付けた文字(そのセルの 1 つぶん)。 */
  text: string;
  /** 書かなかったわけ。 */
  reason: 'readOnly' | 'invalid';
  /** `'invalid'` のとき、列のパーサが読んだ値(`'readOnly'` では読まないので `undefined`)。 */
  value?: unknown;
  /** `'invalid'` のときの検査のメッセージ。 */
  message?: string | undefined;
};

/** `onPasteSkipped` の引数。 */
export type GridPasteSkippedParams<T> = {
  /** 書かなかったセル(貼り付けた文字の順。行ごとに左から)。 */
  cells: GridPasteSkippedCell<T>[];
};

// 追加(validation): エディタ commit の結果です。'rejected' は reject 列の検証 NG
//   (確定拒否・エディタ継続)、'noop' は二重発火ガード等で何もしなかったことを表します。
export type EditorCommitResult =
  | { status: 'committed' }
  | { status: 'rejected'; message: string }
  | { status: 'noop' };

// 追加(grouping ①): 行グルーピングの組み込み集計関数名です(GridColumn.aggFunc の文字列指定)。
export type GridAggFuncName = 'sum' | 'min' | 'max' | 'avg' | 'count';

// 追加(grouping ①): カスタム集計関数の引数です。values はグループ配下 leaf の当該列セル値
//   (getValue 経由)、rows は同じ leaf 行の並びです(いずれもソート適用後の表示順)。
export type GridAggFuncParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  values: unknown[];
  rows: T[];
  column: GridColumn<T, F>;
};

// 追加(grouping ①): カスタム集計関数です。返り値がグループ行の当該列セルに表示されます。
//   グループツリー再構築(rows / order / 対象列の変化)のたびに全グループぶん呼ばれるため、
//   純粋・軽量であること(cellClassName 関数と同じコスト階級)。
export type GridAggFunc<T, F extends GridFrameworkTypes = GridFrameworkTypes> = (params: GridAggFuncParams<T, F>) => unknown;

// 追加(grouping ①): グループ行の公開記述子です。行グルーピング有効時、ビュー行は
//   「leaf 行(従来どおり)or グループ行」になり、グループ行はこの形で表現されます
//   (rowModel.getGroupRow が返す型。leaf 行アクセサ getRow / getSourceIndex はグループ行の
//   viewIndex に対して undefined を返します)。
export type GridGroupRow = {
  kind: 'group';
  // 階層パスを一意に表す開閉状態キーです(列 key + 値の型タグ付き文字列表現を階層連結)。
  //   値ベースのため、データ再取得(行オブジェクト再生成)をまたいで安定します。
  groupKey: string;
  // グループ元の列 key です。
  columnKey: string;
  // グループ値です(空白グループは null)。
  value: unknown;
  // 表示ラベルです(String(value)。空白グループは '(空白)')。
  //   変更(1.1.0 / AP-08): 列の groupLabel が 'formatted' / 関数なら、その文字です。
  label: string;
  // グループ階層です(最上位 0)。
  level: number;
  // 配下の leaf 行数です(子グループを再帰的に含む)。
  leafCount: number;
  // 列 key → 集計値です(aggFunc 指定列のみ。数値対象が 0 件の sum / avg / min / max は
  //   undefined = 空セル表示)。
  aggregates: Record<string, unknown>;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 H-04): 折りたたんでいるか。ハンドルの getGroupRows() が返す記述子に入ります
  //   (グリッドの中の行モデルの記述子には入らない)。
  collapsed?: boolean | undefined;
};

// 追加(1.9.0 / ツリーデータ): 平らな rows と親の行のキーから開閉できる階層の表を作る設定です(treeData prop)。
/**
 * ツリーデータの設定(`treeData` prop。1.9.0 から)。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「ツリーデータ」節と同じ内容です。
 */
export type GridTreeDataOptions<T> = {
  /**
   * 行の親の行のキー(`rowKeyGetter` の値)を返す。`null` / `undefined` は一番上の行。
   * 親のキーが `rows` に無い行と、循環した行は一番上に置く(開発時に 1 回警告)。
   */
  getParentKey: (row: T) => GridRowKey | null | undefined;
  /** 字下げと開閉の印を出す列の `key`(その列は今までどおり編集できる)。 */
  column: string;
  /**
   * 最初に開く深さ。`'all'` は全部開く、数 `n` は深さ `n` 未満の行を開く(`0` なら一番上の行だけが見える)。
   *
   * @defaultValue `'all'`
   */
  defaultOpenDepth?: number | 'all' | undefined;
};

// 追加(1.9.0 / ツリーデータ): ビューの行の木の情報です(rowModel.getTreeRow が返す)。
/** ツリーデータの行の情報(`renderCell` の `ctx.tree` と行モデル)。 */
export type GridTreeRow = {
  /** 深さ(一番上 = 0)。 */
  level: number;
  /** 見えている子があるか(絞り込みで子が全部外れた親は `false`)。 */
  hasChildren: boolean;
  /** 開いているか(子が無い行は `false`)。 */
  open: boolean;
  /** きょうだいの中の位置(1 から)。 */
  posInSet: number;
  /** きょうだいの数。 */
  setSize: number;
  /** 絞り込みで当たった行か(絞り込みが無ければ `true`。当たった行までの親は `false` = 薄い文字)。 */
  matched: boolean;
  /** 子を持つ行の、集計のある列(`aggFunc`)の集計値(列の key → 値)。子の無い行は `undefined`。 */
  aggregates?: Record<string, unknown> | undefined;
};

// 追加(1.9.0 / ツリーデータ): renderCell の文脈の木の情報と開閉の操作です(木があるときだけ)。
/** `renderCell` の `ctx.tree`(ツリーデータのときだけ)。 */
export type CellTreeContext = CellTreeState & {
  /** 開く(`true`)/ 閉じる(`false`)。子が無い行では何もしない。 */
  setOpen: (open: boolean) => void;
};

// 追加(1.9.0 の実アプリの点検 T1-06 / T4-12。案 A「今の見た目 + 目印のクラス」): 木の行のセルの状態です
//   (cellClassName / cellNote の ctx.tree。renderCell の ctx.tree はこれに setOpen を足したもの)。
/** ツリーデータの行のセルの状態(`cellClassName` / `cellNote` の `ctx.tree`)。`renderCell` の `ctx.tree` はこれに `setOpen` を足したもの。 */
export type CellTreeState = {
  /** 深さ(一番上 = 0)。 */
  level: number;
  /** 見えている子があるか。 */
  hasChildren: boolean;
  /** 開いているか。 */
  open: boolean;
  /** 子を持つ行の集計のセル(集計のある列。`value` は集計値で、編集できない)なら `true`。 */
  aggregate: boolean;
};

// 追加(1.9.0 / ツリーデータ): onTreeRowOpenChange の引数です。
/** `onTreeRowOpenChange` の引数。 */
export type TreeRowOpenChangeParams = {
  /** 開閉した行のキー。 */
  rowKey: GridRowKey;
  /** 開いたら `true`。 */
  open: boolean;
};

// 追加(1.9.0 / ツリーデータ): 木の開閉の内部状態です(GridUiState.treeOpen)。
//   - base: 'default' は treeData.defaultOpenDepth で決める / 'open' は全部開く / 'closed' は全部閉じる。
//   - overrides: 行のキー → 開いているか(base より先に見る)。
//   - filtered: 絞り込みの間の開閉の控え(signature = 絞り込みの条件の文字列。条件が変わったら使わない = 当たった行までの
//     親は開く)。絞り込みを外すと base / overrides に戻る。
export type GridTreeOpenState = {
  base: 'default' | 'open' | 'closed';
  overrides: ReadonlyMap<GridRowKey, boolean>;
  filtered: {
    signature: string;
    base: 'open' | 'closed';
    overrides: ReadonlyMap<GridRowKey, boolean>;
  } | null;
};

// 追加: 列定義です。将来のカスタムセル/カスタムヘッダー拡張を見据えています。
/**
 * 列定義です(`columns` prop の要素)。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「GridColumn props」表と同じ内容です。
 * 説明中の「〜節」「下記」は同ファイル内の節を指します。
 */
// 追加(1.16.0 / セルの結合): 列の spanRows の関数に渡す隣り合う 2 行です。
/** 列の `spanRows` の関数の引数(1.16.0 から)。上の行が A、下の行が B。 */
export type GridSpanRowsParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /** 上の行の値(`getValue` があればその値)。 */
  valueA: unknown;
  /** 下の行の値。 */
  valueB: unknown;
  /** 上の行。 */
  rowA: T;
  /** 下の行。 */
  rowB: T;
  /** 列の定義。 */
  column: GridColumn<T, F>;
};

// 追加(1.16.0 / セルの結合): 列の colSpan に渡すセルです。
/** 列の `colSpan` の引数(1.16.0 から)。 */
export type GridColSpanContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /** 行。 */
  row: T;
  /** 表示の行の番号(全ページの通し番号。ハンドルと同じ)。 */
  rowIndex: number;
  /** 行のキー。 */
  rowKey: GridRowKey;
  /** 列の定義。 */
  column: GridColumn<T, F>;
  /** セルの値。 */
  value: unknown;
};

export type GridColumn<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 追加(非依存化 ⑤-1): 束ね型 F を推論可能にする型専用マーカーです(実行時には存在しません)。F は
  //   F['node'] / F['style'] の位置からは推論されないため、列(GridColumn<T, F>)を受け取る React 非依存の
  //   関数が呼び出し側の F(ReactGridTypes 等)をそのまま返せるよう、列型に F を直接載せます。
  /** 型推論用の内部マーカーです(実行時には存在しません)。指定しないでください。 */
  readonly __framework?: F | undefined;
  /** 列の一意キー。 */
  key: string;
  // 明確化(proposals ⑦-b): 未指定 / 空文字('')のときはヘッダー・列メニュー・フィルター
  //   パネル・CSV ヘッダー等の列名表示が key へフォールバックします(現状維持を仕様として明記)。
  //   見出しを空にしたい列は空白 1 文字(' ')等を指定してください。
  /**
   * ヘッダーの表示ラベル。**未指定 / 空文字(`''`)のときは `key` を表示**(列メニュー /
   * フィルターパネル / CSV ヘッダー等の列名表示も同じフォールバック)。
   * ボタン専用列などで見出しを空にしたい場合は空白 1 文字(`' '`)等を指定する。
   */
  title?: string | undefined;
  /** 列幅(px)。 */
  width: number;
  /**
   * リサイズ時の下限幅(未指定時の手動リサイズの下限は 60px。`0` を指定すると 0 まで縮められる)。
   * flex 配分時の下限クランプにも使用(flex 列で未指定なら内部既定 50px)。
   */
  minWidth?: number | undefined;
  /**
   * 上限幅。**未指定なら上限なし**(autoSize は内容にぴったり合わせ、
   * 手動リサイズも自由に広げられます。既定の上限は設けません)。指定すると autoSize / 手動リサイズ /
   * flex 配分の上限クランプに使われます。
   */
  maxWidth?: number | undefined;
  // 追加: 折り返し時(= autoHeight 列)の CSS word-break です。'auto-phrase' は Chromium(Chrome / Edge)で
  //   BudouX による文節折り返しを行います(Firefox / 一部 Safari は未対応)。nowrap(非 autoHeight)列では
  //   折り返し自体が起きないため視覚的効果はありません。既定は未指定(ブラウザ標準 = 禁則つき文字折り返し)。
  /**
   * 折り返し時(= `autoHeight` 列)の CSS `word-break`。`'auto-phrase'` は Chromium(Chrome / Edge)で
   * BudouX による文節折り返し(Firefox / 一部 Safari 未対応)。**nowrap(非 `autoHeight`)
   * 列では折り返し自体が起きないため効果なし**。既定(未指定)はブラウザ標準=禁則つき文字折り返し。
   * 詳細は「日本語テキストの折り返し」節。
   */
  wordBreak?: 'normal' | 'break-all' | 'keep-all' | 'break-word' | 'auto-phrase' | undefined;
  // 追加: 折り返し時の CSS line-break です(禁則処理の強さ)。'strict' で禁則を厳格化します。既定は未指定。
  /**
   * 折り返し時の CSS `line-break`(禁則処理の強さ)。`'strict'` で禁則を厳格化。`wordBreak` 同様、
   * 折り返す列でのみ効果あり。
   */
  lineBreak?: 'auto' | 'loose' | 'normal' | 'strict' | 'anywhere' | undefined;
  // 追加(B3): JS 算出 flex(AG Grid の flex 相当)。center ペイン(非 pinned)の列でのみ有効で、
  //   「利用可能幅 − 固定列合計」を flex 比で配分します(min/max でクランプ)。pinned 列では無視されます。
  //   手動リサイズするとその列は固定 px に変わります(columns が変化するまで固定。以後は flex に復帰)。
  //   ※ 中身の長さに合わせて固定 px を決めたい場合は flex ではなく autoSize を使ってください(別概念)。
  /**
   * center 列(非 pinned)の伸縮比。余り幅(コンテナ幅 − 行ヘッダー − pinned 合計 − `width`
   * 固定列の合計)を flex 比で配分し `minWidth`/`maxWidth` でクランプ。配分した幅は整数
   * px(端数は切り捨てて次の列へ回すため、合計が利用可能幅をはみ出さない)。
   * コンテナ追従でリアクティブに伸縮。手動リサイズで固定 px へ変化(その列の `flex` / `pinned` /
   * `width` 指定が変わるか列のリセットまで固定 → 以後 flex 復帰)。pinned 列では無視。`flex`
   * の列では `width` は使わない(最小の幅にもならず、余り幅が無いと既定の下限 50px まで縮む)。
   * 縮ませたくない幅は `minWidth` で書く。詳細は下記「flex と autoSize」節。
   */
  flex?: number | undefined;
  // 追加(①): この列のリサイズ可否です。未指定時はグリッドの enableColumnResize を継承します
  //   (解決規則: column.resizable ?? enableColumnResize)。false でヘッダーのリサイズハンドルを
  //   描画しません(手動リサイズ不可)。
  /**
   * この列の手動リサイズ可否。`false` でヘッダーのリサイズハンドルを非表示。
   * リサイズハンドルの**ダブルクリック**でその列を内容幅へ autoSize(`false`
   * 時はハンドルが無いため不可。列メニューからの autoSize は引き続き可能)。
   *
   * @defaultValue グリッドの `enableColumnResize` を継承
   */
  resizable?: boolean | undefined;
  // 追加(②-S1): true の列を autoSize(列メニュー / ヘッダー境界ダブルクリック / すべての列の自動調整)の
  //   対象から除外し、consumer が指定した width を維持します(固定幅優先)。テキストで幅を測れない
  //   カスタムUI列(renderCell)や、固定幅で見せたい列に付ける per-column の opt-in です。
  //   未指定(undefined)は従来どおり autoSize 対象です(後方互換)。
  /**
   * `true` で autoSize の対象外(列メニュー / 境界ダブルクリック /
   * すべての列の自動調整すべてでスキップ)。consumer 指定の `width` を維持(固定幅優先)。
   * テキストで測れないカスタムUI列や固定で見せたい列向けの per-column opt-in。
   *
   * @defaultValue `false`
   */
  suppressAutoSize?: boolean | undefined;
  // 追加(②-S2): autoSize の幅見積もり関数です。指定すると、その列の autoSize は「セル内容の
  //   ピクセル幅(セルの padding / border を除く content 幅)」をこの関数から得て、全行の最大 +
  //   セル枠で確定します(テキスト計測 / 候補 / 実 DOM 計測は使いません)。テキスト長が実描画幅と
  //   相関しない renderCell カスタムUI列(例: 横並びのバッジ / チップ)向けの per-column opt-in です。
  //   未指定時は通常の 2 段計測(全行 canvas 候補 → 候補のみ実 DOM 実測)になります。
  /**
   * autoSize の幅見積もり。指定列は「セル内容の content 幅(px・セルの padding/border を除く)」
   * をこの関数から得て、**全行の最大 + セル枠**で確定します(テキスト/候補/実 DOM 計測を使わず、
   * React mount もしません)。テキスト長が実描画幅と相関しない renderCell
   * カスタムUI列(横並びバッジ等)向けの opt-in。返す値は `renderCell` の実描画幅と一致させること。
   */
  estimateCellWidth?: ((row: T, column: GridColumn<T, F>) => number) | undefined;
  // 追加(C1): true の列が auto-height 行の高さを駆動します(複数列指定時は max を採用)。
  //   グリッド props の autoHeight 有効時のみ効きます(無効時はこのフラグは無視)。
  /**
   * この列が auto-height 行の高さを駆動(グリッドの `autoHeight` 有効時のみ)。**autoSize
   * の対象外**(折り返し前提のため。下記「flex と autoSize」の制約を参照)。
   */
  autoHeight?: boolean | undefined;
  // 追加(段階 2 DU-32): auto-height で背の高くなった行での縦の揃え(グリッドの verticalAlign より優先)。
  /**
   * auto-height で伸びた行での、この列の中身の縦の揃え(グリッドの `verticalAlign` より優先)。
   * 書かなければグリッドの指定、それも無ければ `autoHeight` の列は上、ほかの列は真ん中。
   */
  verticalAlign?: GridVerticalAlign | undefined;
  /**
   * 列の表示/非表示。非表示にしても、その列に載った列フィルター / ソートは行の絞り込み /
   * 並べ替えに効き続ける(クイックフィルター = グローバル検索は可視列のみが対象)。
   */
  visible?: boolean | undefined;
  /**
   * この列の編集可否。**未指定の列は編集可**で、`false` または `readOnly: true`
   * で編集不可になる(グリッド全体は `readOnly`、セル単位は `canEditCell`)。
   *
   * @defaultValue `true`(未指定 = 編集可)
   */
  editable?: boolean | undefined;
  /** この列を読み取り専用にする。 */
  readOnly?: boolean | undefined;
  // 追加(10-A): AG Grid 互換の列固定指定です。
  //             未指定 or undefined → 中央スクロール領域に配置されます。
  /**
   * 列固定の方向。固定列(行番号の列を含む)の合計が広すぎて中央に 120px を残せない間は、
   * 右の固定列の内側から、次に左の固定列の内側から順に、
   * 表示の上だけ固定を外して中央でスクロールさせる(`columns` の `pinned` は変えず、
   * 広くなれば固定に戻る。スマホの幅で右の固定列が左の固定列に重なり、中央が見えなかったため。1.0.1
   * から)。列の合計幅が表の幅より狭いときは、
   * 右の固定列は表の右端ではなく中央の列のすぐ右に付く(右端に置きたいときは中央の列のどれかに
   * `flex` を付けて余りの幅を埋める)。
   *
   * @defaultValue undefined = 中央スクロール
   */
  pinned?: GridColumnPinned | undefined;
  // 追加(grouping ①): true でこの列を行グルーピングの対象にします。複数列指定時は columns
  //   配列内の出現順が階層順です。グルーピング有効時、この列は表示から自動的に外れ、先頭の
  //   自動グループ列(ツリー表示)へ集約されます。clientSide 行モデル限定で、SSRM
  //   (dataSource 指定時)では無効です(開発時警告)。
  /**
   * `true` でこの列を行グルーピングの対象にする(複数指定時は `columns` 配列の出現順が階層順)。
   * 有効時はグループ元列が表示から外れ、先頭に自動グループ列(ツリー表示)が注入される。**clientSide
   * 限定**(serverSide では無視 + 開発時警告)。列のどれかに `rowGroup` を書いている(`false` を含む)
   * 表では、列メニューに「この列でグループ化」/「グループ化を外す」が出る(`onColumnsChange`
   * が要る。`rowGroup` を書いた列だけでなく、集計のある列と最後のデータ列を除くすべての列に出る)。
   * 詳細は「行グルーピング + 集計」節。
   */
  rowGroup?: boolean | undefined;
  // 追加(grouping ①): グルーピング時のこの列の集計です。組み込み(GridAggFuncName)または
  //   カスタム関数(GridAggFunc)。組み込みは値駆動の数値集計で、Number() 変換で有限に
  //   ならない値と空値(null / undefined / '')は対象外です(count のみ leaf 行数)。
  //   rowGroup 列がないときは無視されます。
  /**
   * グルーピング時と合計行(`totalRow`)のこの列の集計。
   * 組み込みは数値と数値の文字列だけを数える集計(空値・空白だけの文字列・`true` /
   * `false`・`Date`・配列などは対象外、`count` は配下 leaf 行数 / 合計行では対象の行数)。
   * 関数でカスタム集計可(返り値がグループ行 / 合計行に表示)。ツリーデータ(`treeData`)では、
   * 子を持つ行のこの列のセルに下にある末端の行の集計を出す(1.9.0 から。「ツリーデータ」節)。
   * `rowGroup` 列も `totalRow` も `treeData` もないときは無視。
   */
  aggFunc?: GridAggFuncName | GridAggFunc<T, F> | undefined;
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08): グループ行の見出しの文字です(既定 'value' = String(値))。
  //   'formatted' は列の valueFormatter、関数はその返り値(row はそのグループの最初の行)。空白のグループは「(空白)」のまま。
  /**
   * 行グルーピングのグループ行の見出しの文字(1.1.0 から)。`'value'` は値の文字(1.0 までと同じ)、
   * `'formatted'` は列の `valueFormatter`(セルと同じ表示名。無ければ値の文字)、
   * 関数はその返り値(`row` はそのグループの最初の行)。空白のグループは「(空白)」のまま。
   * エクスポートの小計の行の見出しはコピーと同じ規則(`formatClipboardValue`)。
   * 詳細は「値と表示名が別の列」節。
   *
   * @defaultValue `'value'`
   */
  groupLabel?: 'value' | 'formatted' | CellValueFormatter<T, F> | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 E-09): false で選択範囲の集計の合計 / 平均(と最小 / 最大)に数えません(データの個数には数える)。
  /**
   * `false` で、この列のセルを選択範囲の集計(`showSelectionAggregates`)の合計 / 平均(と
   * `slotContext.selectionAggregates` の最小 / 最大)に数えない。データの個数には数える(1.2.0
   * から)。JAN・郵便番号・社員番号のように数字の文字列でも数ではない列に使う。
   * グループ集計と合計行(`aggFunc`)には効かない。
   *
   * @defaultValue `true`
   */
  selectionAggregate?: boolean | undefined;
  // 追加(1.3.0 / Solid 版の品質の段 2 の要望): false で CSV / TSV の書き出しと getExportData から外します(範囲のコピーには出す)。
  /**
   * `false` で、この列を CSV / TSV の書き出し(`exportCsv` / `downloadCsv`。scope `'selection'` も)
   * と `getExportData` から外す(1.3.0 から)。操作のボタンの列や社内だけの ID の列に使う。
   * 範囲を選んだコピー(`Ctrl/Cmd+C`)には今までどおり出す(選んだとおりに写す)。行を外すのは props の
   * `isRowExportable`。
   *
   * @defaultValue `true`
   */
  exportable?: boolean | undefined;
  // 追加(1.16.0 / セルの結合): 今の並びで同じ値の行を縦に 1 つのセルにします(機能 cellSpan。core logic/cellSpans)。
  /**
   * `true` で、今の並び(並べ替え・絞り込み・開閉の後)で値が同じ隣り合う行を縦に 1
   * つのセルにする(1.16.0 から。`/lite` では `cellSpanFeature` が要る)。値は `Object.is`
   * で比べ(`Date` は時刻、配列は中身)、空の値(`null` / `undefined` / `''` / 空の配列)は結ばない。
   * 関数なら `{ valueA, valueB, rowA, rowB, column }`(上の行が A)を受けて、その答えで結ぶ。
   * 行のデータは変えず見え方だけを変える。詳細は「セルの結合」節。
   */
  spanRows?: boolean | ((params: GridSpanRowsParams<T, F>) => boolean) | undefined;
  // 追加(1.16.0 / セルの結合): セルが右の列も使います(行ごとに呼ぶ。自分を含む列の数。1 以下は結ばない)。
  /**
   * このセルが使う列の数(自分を含む。1 以下は結ばない)を返す(1.16.0 から)。`ctx` は
   * `{ row, rowIndex, rowKey, column, value }`。見えている列で数え、固定の境(左固定 / 中央 /
   * 右固定)と合成列は越えない。縦の結合(`spanRows`)と重なったら縦が勝つ。
   * 行ごとに呼ぶので純粋で軽いこと。答えは行のオブジェクトごとに覚える(同じ行のオブジェクトなら、
   * 並べ替えで `rowIndex` が変わっても呼び直さない)ので、答えは `row` と `value` から決める。
   * 詳細は「セルの結合」節。
   */
  colSpan?: ((ctx: GridColSpanContext<T, F>) => number) | undefined;
  /**
   * 値アクセサ。`setValue` の無い列へ書き込むと値は `row[key]` へ入り、表示(`getValue`)
   * は変わらない。計算列は `editable: false` にするか `setValue` を渡す(開発時は、
   * 行に無いプロパティを足した列ごとに 1 回 console.warn)。
   *
   * @defaultValue `row[key]`
   */
  getValue?: ((row: T) => unknown) | undefined;
  /** 値ライター(新しい行を返す)。 */
  setValue?: ((row: T, value: unknown) => T) | undefined;
  /**
   * カスタムセル描画。`detailRow` prop 有効時は
   * `ctx.detail`(`{ expanded, expandable, toggle, setExpanded }`)
   * で[展開行](https://spreadsheet-grid.vercel.app/docs/guides/detail-row)
   * のトグルを自前配置できる。
   *
   * @defaultValue プレーン `<span>`
   */
  renderCell?: ((ctx: CellRenderContext<T, F>) => F['node']) | undefined;
  // 追加(UI CSS移行): セルへ付与する追加 className(条件付きスタイル)。文字列 or 関数。
  //   関数版は CellStyleContext を受け取り、値や状態に応じてクラスを返せます(例: Tailwind)。
  //   基底クラス(.ssg-body-cell)は @layer ssg-base のため、ここで返したクラスが特異度を
  //   気にせず背景等を上書きできます(選択 / アクティブは別オーバーレイなので共存します)。
  // 変更(slot-props): 文字列に加えて `{ className, style }` 形(StyleX の stylex.props() 戻り値)も
  //   受けます(関数版も同じ形を返せます)。style はセル要素へインラインで付与され、座標 / 寸法
  //   (left / width / height 等)はグリッドが後勝ちで上書きします。
  /**
   * セルへ付与する追加 class(条件付きスタイル)。`GridSlotProps` = `string | { className?, style? }`
   * で、StyleX の `stylex.props(...)` をそのまま返せる(`style` はセルへインライン付与。座標 /
   * 寸法はグリッドが後勝ち)。関数版は値 / 状態に応じて返せる。`ctx` には view の `rowIndex` に加え
   * source 基準の `sourceRowIndex` / `rowKey` が入る(ソート / フィルター ON でも source
   * 行基準のデータと突き合わせ可能。「補助型」節参照)。基底 `.ssg-body-cell` は未レイヤー・特異度
   * (0,1,0)。確実な上書きは `.ssg-body-cell.my-class` の連結を推奨。
   */
  cellClassName?:
    | GridSlotProps<F>
    | ((ctx: CellStyleContext<T, F>) => GridSlotProps<F> | undefined) | undefined;
  // 追加(G-3): セルのメモ(FarPoint SPREAD のセルメモ / Excel のメモ相当)。文字列を返したセルに右上の印
  //   (.ssg-body-cell--has-note。色は --ssg-note-indicator)を出し、マウスを乗せるとその文字列を既存のカスタム
  //   ツールチップ(data-ssg-tooltip)で表示します(\n で改行)。入力エラー(validate の mark)と同じセルでは
  //   「エラー → 改行 → メモ」の順につなぎます。描画中のセルだけ評価します(cellClassName の関数版と同コスト階級)。
  //   CSV / TSV / クリップボード / getExportData には含めません。
  /**
   * セルのメモ(FarPoint SPREAD のセルメモ / Excel のメモ相当)。文字列を返したセルの右上に印(10px
   * の三角。色はトークン `--ssg-note-indicator`)を出し、
   * マウスを乗せるとその文字列をツールチップで表示する(`\n` で改行)。`undefined` / `null` /
   * 空文字(空白だけを含む)なら何も出さない。`ctx` は `cellClassName` の関数版と同じ。
   * 入力エラー(`validate` の mark)と同じセルでは、エラーの 6px
   * の赤い三角がメモの三角の上に重なって両方見え、ツールチップは「エラー → 改行 → メモ」の順。
   * 描画中のセルだけ評価する(`cellClassName` 関数と同じコスト階級)。CSV / TSV /
   * クリップボードには含めない。`getExportData` は `includeNotes: true` のときだけ `notes`
   * に入れる(1.18.0 から。画面で書いたメモ `cellNotes` と改行でつなぐ)。
   * 詳細は「セルのメモ(`cellNote`)」節。
   */
  cellNote?: ((ctx: CellStyleContext<T, F>) => string | null | undefined) | undefined;
  // 追加(F-3): 条件付き書式ヘルパー。JSDoc は API_REFERENCE の表から生成。
  /**
   * **条件付き書式**。既定セルの描画に、値の「量」/「向き」/「状態」を重ねる。`dataBar`(背景の帯。
   * `min` / `max` 省略時はビュー行 = フィルター / ソート適用後の数値から自動集計、負の値は 0
   * の軸から左へ。`color` / `negativeColor` / `showValue: false` で帯だけ)/
   * `colorScale`(セル背景を段階的に染める。`type: 'sequential'`(既定。淡 → 濃)/ `'diverging'`(`mid`
   * を中立色に負側 / 正側を別の色相で。`colors` で色の段を差し替え)/ `chips`(値 → 色味
   * `'neutral' | 'info' | 'good' | 'warning' | 'critical'` か `{ tone, label, icon, color }`
   * のマップ、または `ctx` から返す関数。アイコン + ラベルのピル)。複数を同時指定可。表示だけで、
   * エクスポート / コピー / ソート / フィルターには影響しない。色はトークン `--ssg-cf-*`。
   * 詳細は「条件付き書式(`conditionalFormat`)」節。
   */
  conditionalFormat?: GridConditionalFormat<T, F> | undefined;
  // 追加(③): セル内容の水平寄せ(UI 表示のみ・元の値は不変)。未指定は左。
  //   セル表示と編集 input の双方へ反映します(renderCell 指定時もセルコンテナへ適用)。
  /**
   * セル内容の水平寄せ(UI 表示のみ・元の値は不変)。セル表示と編集 input に反映。
   *
   * @defaultValue `'left'`
   */
  align?: 'left' | 'center' | 'right' | undefined;
  // 追加(DevBI の報告 2026-11-07): 列見出しの水平寄せ。未指定は align と同じ(右寄せの数値列は見出しも右)。
  //   見出しだけ変えたい列に書きます。右寄せは並びを鏡写しにします(状態をラベルの左、ホバーの操作も左)。
  /**
   * 列見出しの水平寄せ(書かなければ `align` に合わせる。見出しだけ変えたい列に書く)。`'right'`
   * は並びを鏡写しにする(並べ替えの矢印とフィルターの印をラベルの左、ホバーで出る grip と ⋮ も左)。
   * `'center'` は文字だけ中央で、印と操作は右(印が出ているときは印を除いた幅の中で中央)。
   * `renderHeader` の中身にも効く(器の `text-align`)。列幅の自動調整の見出しの幅は変わらない。
   *
   * @defaultValue `align` と同じ
   */
  headerAlign?: 'left' | 'center' | 'right' | undefined;
  // 追加(③): セル表示値の整形(UI 表示のみ・元の値/編集/コピー/ソート/フィルターに影響しません)。
  //   renderCell 未指定の既定セルが本関数の返り値を表示します(renderCell 指定時は無視)。
  //   組み込みの numberFormatter 等を渡せます(バレルから公開)。
  /**
   * セル表示値の整形(UI 表示のみ)。`renderCell` 未指定の既定セルが返り値を表示。組み込み
   * `numberFormatter` 等を渡せる。
   * 元の値/編集/コピー/ソート/フィルターには影響しない(全体フィルターは `globalFilterMatch`、
   * グループ行の見出しは `groupLabel: 'formatted'` で使える。1.1.0 から)。
   * グループ行の集計値と合計行の値の整形にも使い、そのときは元の行が無いので `row` は
   * `undefined`(型は `T | undefined`。`row` を読むときは `row?.x` と書く)。
   */
  valueFormatter?: CellValueFormatter<T, F> | undefined;
  /**
   * カスタムヘッダー描画。中に置いたボタン / 入力欄 / リンク等(`button` / `input` / `select` /
   * `textarea` / `a[href]` / `label` / `contenteditable` / `role="button"` 等)
   * を押したときは列の範囲選択を始めない(既定動作も止めないため入力欄にフォーカスが入る)。
   * それ以外の部分を押すと従来どおり列を選択する。細い列(120px 未満)では、
   * ポインタが中のボタン等の上にある間はホバーで出る操作(並べ替えのつまみ / 列メニューの ⋮)を隠し、
   * 上に重なった操作ではなく中のボタンが押されるようにする(1.3.0 から。
   * 見出しの空いた所では今までどおり出る)。
   */
  renderHeader?: ((ctx: HeaderRenderContext<T, F>) => F['node']) | undefined;
  // 変更(12-A): 'set' を追加します。AG Grid の Set Filter 相当
  //             (チェックボックス一覧 + 検索 + Select All)の UI になります。
  // 変更(filter-ext B): 'numberSet' を追加します。数値条件(演算子 + 値)と Set 一覧を
  //             1 つの popover に縦に並べて AND 結合する複合フィルターです。条件を適用すると
  //             Set 候補が条件を満たす値だけに連動して絞られます。
  // 変更(filter-ext C): 'textSet' を追加します(numberSet のテキスト版。演算子は
  //             含む / 等しい / 始まる / 終わる / 空白 / 空白でない)。
  // 変更(filter-ext D): 'dateSet' を追加します(日付版。条件は 範囲 / 以降 / 以前 / 等しい /
  //             等しくない / 空白 / 空白でない + 相対プリセット(今日 / 今月 / 過去 30 日)。
  //             Set 部分は年 / 月 / 日の 3 階層ツリーになります)。
  // 変更(filter-ext E): 'auto' を追加します(列の値から numberSet / textSet / dateSet を
  //             自動判定。詳細は ColumnFilterTypeOption / logic/inferFilterType.ts)。
  /**
   * フィルター UI の種別。`'auto'` は列の値から `numberSet` / `textSet` / `dateSet` を自動判定する
   * opt-in(下記「filterType: 'auto'(自動判定)」節)。`'numberSet'` / `'textSet'` / `'dateSet'`
   * は条件(演算子 + 値)と Set 一覧を 1 つの popover に縦に並べて **AND
   * 結合**する複合フィルター(条件を適用すると Set 候補が連動して絞られる。
   * 候補外になった値の選択は破棄せず保持)。numberSet の一覧は数の順(数でない値はその後ろ、
   * 空白は最後。`filterOptions` / `getFilterOptions` で渡した候補は渡した順)。numberSet の演算子は
   * 以上 / より大きい / 以下 / 未満 / に等しい / に等しくない / 範囲 / 空白 / 空白でない、textSet
   * は を含む / に等しい / で始まる / で終わる / 空白 / 空白でない(判定は大文字小文字無視)。dateSet
   * は 範囲 / 以降 / 以前 / に等しい / に等しくない / 空白 / 空白でない + 相対プリセット(今日 /
   * 今月 / 過去 30 日。**相対のまま保存され評価のたびに解決**)で、Set 部分は年 / 月 / 日の 3
   * 階層ツリー(親は 3 状態チェック)になる。
   */
  filterType?: ColumnFilterTypeOption | undefined;
  // 追加: select / set フィルター時の候補です。未指定時は rows から自動収集します。
  // 変更(proposals ②): readonly 配列も受け付けます(as const 定義の候補をそのまま渡せます)。
  /**
   * select / set / numberSet / textSet / dateSet の候補(readonly / `as const` 配列も可)。
   *
   * @defaultValue rows から自動収集
   */
  filterOptions?: readonly GridSelectFilterOption[] | undefined;
  // 追加(1.17.0 / 見出しのフィルター欄): この列の欄。false で出さない、{ operators } でこの列だけ条件のボタン。
  /**
   * この列の見出しのフィルター欄(1.17.0 から)。`false` で欄を出さない(空のセル)。
   * `{ operators: true }` / `{ operators: false }` でこの列だけ条件のボタンを出す / 出さない。
   * グリッドの `headerFilters` があるときだけ効く。
   */
  headerFilter?: false | GridHeaderFiltersOptions | undefined;
  // 追加(1.17.0 / 2 つの条件): この列に置ける条件の数(グリッドの filterConditions より先)。
  /**
   * この列に置ける条件の数(1.17.0 から)。`2` で 2 つ目の条件を足せる。number / numberSet / textSet
   * / dateSet / text / date の列だけで効く(select / set / custom では効かず、開発時に 1 回警告)。
   *
   * @defaultValue グリッドの `filterConditions`
   */
  filterConditions?: 1 | 2 | undefined;
  // 追加(preset-opt): dateSet フィルターの相対プリセットチップの構成です。
  //   - 未指定: ビルトイン 3 種(今日 / 今月 / 過去 30 日)を表示(従来挙動)。
  //   - false または []: チップ行そのものを非表示にします(オプトアウト)。
  //   - 配列: 表示順どおりに描画します。ビルトイン ID('today' 等)の再利用と、
  //     カスタム定義({ id, label, resolve })を混在できます。カスタムの評価は
  //     フィルター再計算のたびに resolve(now) で解決されます(ビルトイン同様の相対保存)。
  //     注記: 保存値には id だけが載るため、列定義からカスタム ID を外すと既存の保存
  //     フィルターは「条件なし」として評価されます(serverSide では id がそのまま
  //     dataSource へ渡るため、解釈はサーバ側の責務です)。
  /**
   * dateSet の相対プリセットチップの構成。`false` / `[]` でチップ行を非表示(オプトアウト)。
   * 配列はビルトイン ID(`'today'` / `'thisMonth'` / `'last30days'`)の再利用とカスタム定義
   * `{ id, label, resolve }` を表示順のまま混在可。詳細は下記「dateSet
   * の相対プリセット(dateFilterPresets)」節。
   *
   * @defaultValue ビルトイン 3 種
   */
  dateFilterPresets?: false | readonly DateFilterPresetOption[] | undefined;
  /**
   * カスタムフィルター述語。`filterValue` は入力した値そのものではなく、
   * その列のフィルターの記述子(`ColumnFilterValue`)。`filterType: 'custom'` なら
   * `{ kind: 'custom', value: 入力した文字列 }`、ほかの種別ならその種別の形(「列フィルターの wire
   * format」と同じ)。指定するとどの `filterType` でも組み込みの判定より優先する。
   * `filterType: 'custom'` のフィルター画面は文字の入力欄 1 つ(text と同じ画面で、
   * 文言も「部分一致で絞り込み」のまま)で、`filterFn` が無ければ部分一致で絞る。
   */
  filterFn?: ((row: T, filterValue: unknown) => boolean) | undefined;
  // 追加(editor 基盤): セルエディタ種別です。未指定は text(プレーンテキスト編集)。
  //   編集可否は従来どおり editable / readOnly / canEditCell で判定されます(editor は種別のみ)。
  /**
   * セルエディタ種別(判別共用体)。
   * `{ type: 'text' | 'number' | 'select' | 'date' | 'time' | 'datetime' | 'checkbox' | 'custom', ... }`(`time`
   * / `datetime` は 1.11.0 から)。行ごとに変えるときは `editorForRow`。詳細は「セルエディタ」節。
   *
   * @defaultValue text 相当
   */
  editor?: GridColumnEditor<T, F> | undefined;
  // 追加(1.11.0 / 行ごとのエディタ): 行ごとにエディタを変える関数です。返した値が editor に勝ち、undefined なら editor を使います。
  //   描く途中で呼ぶので純粋にします(select の options の関数と同じ決まり)。行が無い所(列フィルターの filterType: 'auto' の推定・
  //   条件の要約の select の名前・/ai の条件・focusNewRow() の列)は editor を使います。解決は core logic/columnEditor の resolveColumnEditor。
  //   editor の型を広げなかったのは、column.editor?.type を読む利用側のコードを型エラーにしないため。
  /**
   * 行ごとのエディタ(1.11.0 から)。返したエディタが `editor` に勝ち、`undefined` を返した行は
   * `editor`。行の無い所(列フィルターの `filterType: 'auto'` の推定など)は `editor` を使う。
   * 描く途中で呼ばれるので純粋で軽いこと(select の `options` の関数と同じ)。
   * 詳細は「行ごとのエディタ」節。
   */
  editorForRow?: ((row: T) => GridColumnEditor<T, F> | undefined) | undefined;
  // 追加(validation): セル値の検証関数です。純粋・軽量であること(cellClassName 関数と同じ
  //   コスト階級で、描画中の可視セルごとに毎レンダー評価されます)。
  /**
   * セル値の検証。`true`=有効 / `false`=無効(既定メッセージ)/
   * `string`・`{ message }`=無効+メッセージ。**純粋・軽量であること**(描画中の可視セルごとに毎レンダー評価。
   * `cellClassName` 関数と同コスト階級)。number エディタの `min` / `max` / `integer` の検査は
   * `validate` の後(`validate` の NG はそのメッセージ、通した値だけ組み込みの検査)。
   * 詳細は「バリデーション」節。
   */
  validate?: ((ctx: CellValidationContext<T, F>) => CellValidationResult) | undefined;
  // 追加(validation): 検証 NG 時の動作です。既定 'mark'(値は入るが invalid 表示)。
  /**
   * 検証 NG 時の動作。`'mark'`=値は入るがセルに invalid 表示 / `'reject'`=書き込み自体を拒否。
   *
   * @defaultValue `'mark'`
   */
  validationMode?: GridValidationMode | undefined;
  /**
   * 「文字列 → セル値」のパーサ(貼り付け / クリア / エディタ commit
   * で共通)。**明示指定が常に優先**。未指定で `editor` が number / date / checkbox
   * のときは種別の既定パーサが自動供給されます(「セルエディタ」節の表参照)。number
   * の既定と同じ読み方に通貨記号などを足すときは組み込みの `numberParser({ strip })`(1.1.0 から。
   * 「貼り付けで読めない値」節)。
   *
   * @defaultValue editor 既定パーサ
   */
  parseClipboardValue?: ((raw: string, row: T) => unknown) | undefined;
  /**
   * コピー時のフォーマッタ(CSV / TSV と `getExportData` の `text` も同じ)。未指定で select
   * エディタの `clipboard: 'label'` の列は候補の label(1.1.0 から)。
   */
  formatClipboardValue?: ((value: unknown, row: T) => string) | undefined;
};

// 追加: 列リサイズ用のドラッグ状態です。初版では reducer 側の設計だけ入れます。
export type ColumnResizeDragState = {
  type: 'columnResize';
  columnKey: string;
  startX: number;
  startWidth: number;
  minWidth: number;
  maxWidth: number;
  // 追加(1.6.0 / 列見出しの多段化): グループの見出しの右端を引いたとき、合計の幅から中の列の幅を決める関数(今の幅の比)。
  //   columnKey / startWidth はグループの最後の列と、中の列の幅の合計です。計算は列のグループの機能(core logic/columnGroups の
  //   createColumnGroupResize)が持ち、機能の無い構成の reducer には入りません。
  resolveWidths?: ((nextTotal: number) => Record<string, number>) | undefined;
};

// 追加: セル範囲選択用のドラッグ状態です。
// 変更(11-B2): current を削除しました。ドラッグ中の「現在位置」は selection 側
//              (range.end / endRow / endCol)が唯一の正であり、dragState には
//              ドラッグ開始時に確定する不変情報(anchor)のみを持たせます。
//              これにより update 系 action で dragState を作り直す必要がなくなり、
//              ドラッグ中の dragState 参照が恒久的に安定します。
export type CellSelectionDragState = {
  type: 'selection';
  selectionKind: 'cell';
  anchor: CellCoord;
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足しているドラッグ(Esc で足していた範囲だけ外す)。
  adding?: true | undefined;
};

// 追加: 行選択用のドラッグ状態です。
// 変更(11-B2): currentRow を削除しました(理由は CellSelectionDragState と同じ)。
export type RowSelectionDragState = {
  type: 'selection';
  selectionKind: 'row';
  anchorRow: number;
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足しているドラッグ(Esc で足していた範囲だけ外す)。
  adding?: true | undefined;
};

// 追加: 列選択用のドラッグ状態です。
// 変更(11-B2): currentCol を削除しました(理由は CellSelectionDragState と同じ)。
export type ColumnSelectionDragState = {
  type: 'selection';
  selectionKind: 'col';
  anchorCol: number;
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足しているドラッグ(Esc で足していた範囲だけ外す)。
  adding?: true | undefined;
};

// 追加: Grid 内部 UI state です。rows は外部 controlled とし、ここには持ちません。
export type GridUiState = {
  activeCell: CellCoord | null;
  selection: GridSelection;
  // 追加(行選択): チェックボックス行選択の状態(セル範囲選択 selection とは別)。
  rowSelection: RowSelectionState;
  editingCell: CellCoord | null;
  dragState:
    | CellSelectionDragState
    | RowSelectionDragState
    | ColumnSelectionDragState
    | ColumnResizeDragState
    | null;
  columnWidths: Record<string, number>;
  filters: GridFilterState;
  sort: GridSortState;
  // 追加(grouping ②): 折りたたみ中のグループキー集合です(GridGroupRow.groupKey。既定 =
  //   空集合 = 全展開)。値ベースのキーのため rows 再取得をまたいで維持され、存在しない
  //   キーは flatten 時に単に無視されます(グルーピング列変更後の残骸キーは無害)。
  //   undo/redo の履歴対象外です(表示状態であってデータ変更ではないため)。
  collapsedGroupKeys: ReadonlySet<string>;
  // 追加(detail ②): 展開中の展開行(detail)のマスター行キー集合です(rowKeyGetter の値。
  //   既定 = 空集合 = 全て閉)。値ベースのキーのためソート / フィルター / rows 差し替えを
  //   またいで維持され、表示中に存在しないキーは単に描画されません(無害)。
  //   undo/redo の履歴対象外です(表示状態であってデータ変更ではないため)。
  expandedDetailRowKeys: ReadonlySet<GridRowKey>;
  // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループの key(GridColumnGroup.key。既定 = 無し = すべて開く)。
  //   省略可にしてあるのは、core を直接使って GridUiState を組み立てている利用側を壊さないためです(無い = 空)。
  //   undo/redo の履歴対象外です(表示状態であってデータ変更ではないため)。
  closedColumnGroupKeys?: ReadonlySet<string> | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の開閉(無い = 既定 = treeData.defaultOpenDepth)。省略可なのは closedColumnGroupKeys と同じ理由です。
  //   undo/redo の履歴対象外です。
  treeOpen?: GridTreeOpenState | undefined;
  // 追加(1.15.0 / ページ送り): 今のページ(0 始まり。無い = 0)と、選んだ 1 ページの行の数(無い = pagination.pageSize の値)。
  //   ページ送りが効いている間は activeCell / selection / editingCell の row はこのページの中の番号です(グリッドの内部。公開の
  //   座標は全ページの通し番号へ足して出す)。省略可なのは closedColumnGroupKeys と同じ理由です。undo/redo の履歴対象外です。
  page?: number | undefined;
  pageSize?: number | undefined;
  // 追加(1.19.0 / 複数の範囲 multiRangeSelection): 先に足した範囲(足した順。selection が最後の範囲 = アクティブセルのある範囲)。
  //   無い = 範囲は selection の 1 つだけ。足した範囲は selection と同じくページの中の番号です。並べ替え・絞り込み・ページ替え・
  //   ほかの選択の操作で外れます(model/gridReducer)。undo/redo の履歴は範囲も戻します。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
};

// 追加: 選択統計の派生 summary です。
export type SpreadsheetGridSelectionStats = {
  selectedCellCount: number;
  selectedRowCount: number;
  selectedColumnCount: number;
};

// 追加: topBar / bottomBar でそのまま使える派生 summary です。
// 追加(段階 2 DU-32): auto-height で背の高くなった行での縦の揃え(グリッドと列の verticalAlign)。
export type GridVerticalAlign = 'top' | 'center';

// 追加(段階 2 DU-18): グリッドの文言(`localeText` prop)。`{name}` の所は値に置き換えます。
// 変更(英語対応): バーだけでなく、グリッドが自分で出す文言(メニュー・列フィルター・ツールパネル・検索・読み上げの名前・
//   検証のメッセージなど)をすべてここへ集めました。既定は日本語、英語は `/locales/en` の `localeTextEn`。
//   値は文字列か、値を受け取って文字列を返す関数(英語の「1 column」「3 columns」のように数で言い方を変えるため)。
/**
 * 値を埋める文言です。文字列なら `{name}` の所が値に置き換わり、関数なら値を受け取って文字列を返します。
 */
export type GridLocaleTextTemplate<P> = string | ((values: P) => string);

/**
 * グリッドの文言です(`localeText` prop に変えたいキーだけを渡します)。既定は日本語で、英語は
 * `@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn` です。
 */
export type GridLocaleText = {
  // ── 上部 / 下部のバー ──
  /** 行の件数。`{shown}` = 表示中の行数、`{total}` = 全部の行数(ラベル行は数えない)。既定 `行 {shown} / {total}`、英語 `Rows {shown} of {total}`。 */
  rowCount: GridLocaleTextTemplate<{ shown: number; total: number }>;
  /** 列の件数。`{shown}` = 表示中の列数、`{total}` = 全部の列数。既定 `列 {shown} / {total}`、英語 `Columns {shown} of {total}`。 */
  columnCount: GridLocaleTextTemplate<{ shown: number; total: number }>;
  /** 絞り込みの要約。`{value}` は `none` / `filterGlobal` / `filterColumns`(両方なら ` + ` でつなぐ)。既定 `絞り込み: {value}`、英語 `Filter: {value}`。 */
  filterSummary: GridLocaleTextTemplate<{ value: string }>;
  /** 検索欄の文字(`{text}`。長いと 16 文字で切る)。既定 `「{text}」`、英語 `"{text}"`。 */
  filterGlobal: GridLocaleTextTemplate<{ text: string }>;
  /** 列の絞り込みの数(`{count}`)。既定 `{count} 列`、英語は数で変わる(関数)。 */
  filterColumns: GridLocaleTextTemplate<{ count: number }>;
  /** 並び替えの要約。`{value}` は `none` か、`sortEntry` を `listSeparator` でつないだもの。既定 `並び替え: {value}`、英語 `Sort: {value}`。 */
  sortSummary: GridLocaleTextTemplate<{ value: string }>;
  /** 並び替えの 1 列。`{column}` = 列の見出し、`{direction}` = `sortAscending` / `sortDescending`。既定 `{column}({direction})`、英語 `{column} ({direction})`。 */
  sortEntry: GridLocaleTextTemplate<{ column: string; direction: string }>;
  /** 昇順(バーの要約)。既定 `昇順`、英語 `ascending`。 */
  sortAscending: string;
  /** 降順(バーの要約)。既定 `降順`、英語 `descending`。 */
  sortDescending: string;
  /** アクティブセルの番地(`{cell}`。無ければ `none`)。既定 `セル {cell}`、英語 `Cell {cell}`。 */
  activeCell: GridLocaleTextTemplate<{ cell: string }>;
  /** 選択範囲(`{range}`。`B3:D5` / 行 `3:5` / 列 `B:D`。無ければ `none`)。既定 `範囲 {range}`、英語 `Range {range}`。 */
  selection: GridLocaleTextTemplate<{ range: string }>;
  /** 選択範囲の大きさ。`{cells}` = セル数、`{rows}` = 行数。既定 `{cells} セル / {rows} 行`、英語は数で変わる(関数)。 */
  selectionSize: GridLocaleTextTemplate<{ cells: number; rows: number }>;
  /** 選択範囲の列数(`{count}`)。既定 `{count} 列`、英語は数で変わる(関数)。 */
  selectedColumns: GridLocaleTextTemplate<{ count: number }>;
  /** 展開のボタンの列の名前(アクティブセルがこの列にあるときの番地「詳細 7」)。既定 `詳細`、英語 `Details`。 */
  detailColumnName: string;
  /** 行を動かすハンドルの列の名前(番地「移動 7」)。既定 `移動`、英語 `Move`。 */
  rowDragColumnName: string;
  /** 選択範囲の集計の平均。既定 `平均`、英語 `Average`。 */
  aggregateAverage: string;
  /** 選択範囲の集計のデータの個数。既定 `データの個数`、英語 `Count`。 */
  aggregateCount: string;
  /** 選択範囲の集計の合計。既定 `合計`、英語 `Sum`。 */
  aggregateSum: string;
  /** 大きな選択範囲を集計している間(`{percent}` = 進み具合)。既定 `集計中… {percent}%`、英語 `Calculating… {percent}%`。 */
  aggregateComputing: GridLocaleTextTemplate<{ percent: number }>;
  /** serverSide で読み込んでいない行を飛ばして集計したときの添え書き。既定 `読み込み済みの行のみ`、英語 `Loaded rows only`。 */
  aggregatePartial: string;
  /** 「なし」(絞り込み / 並び替え / アクティブセル / 選択範囲が無いとき)。既定 `なし`、英語 `—`。 */
  none: string;
  /** 並べた項目の区切り(並び替えの列)。既定 `、`、英語 `, `。 */
  listSeparator: string;
  /** 複数選択(select の `multiple`)の値をつなぐ区切り(1.11.0 から)。画面の名前・検索・コピー・CSV・エクスポートの文字で使い、貼り付けた文字もこれ(と「、」「,」「，」)で分ける。既定 `、`、英語 `, `。 */
  multiSelectSeparator: string;
  /** 上部バーの検索欄の placeholder(prop `globalFilterPlaceholder` を渡せばそちら)。既定 `グローバルフィルター`、英語 `Filter all columns`。 */
  globalFilterPlaceholder: string;
  /** 上部バーの検索欄の読み上げの名前(placeholder を空にしたとき)。既定 `表全体を検索`、英語 `Search the whole table`。 */
  globalFilterLabel: string;
  /** 上部バーの検索欄の × の読み上げの名前。既定 `フィルターをクリア`、英語 `Clear filter`。 */
  clearGlobalFilter: string;
  /** 上部バーの絞り込みの要約(押せるとき)のツールチップと、読み上げの名前の後半(前半は見えている要約。1.0.2 から。1.0.1 まではこの文だけが名前)。既定 `フィルター管理パネルを開閉`、英語 `Show or hide the filter panel`。 */
  toggleFilterPanel: string;
  // ── 共通 ──
  /** 「クリア」のボタン / ツールチップ。既定 `クリア`、英語 `Clear`。 */
  clear: string;
  /** 「すべてクリア」のボタン。既定 `すべてクリア`、英語 `Clear all`。 */
  clearAll: string;
  /** 「閉じる」のボタン / 読み上げの名前。既定 `閉じる`、英語 `Close`。 */
  close: string;
  /** 列フィルターの「適用」。既定 `適用`、英語 `Apply`。 */
  apply: string;
  /** 読み込みに失敗したときの「再試行」。既定 `再試行`、英語 `Retry`。 */
  retry: string;
  /** 空の値の表示(グループ、列フィルターの候補、条件の要約)。既定 `(空白)`、英語 `(Blank)`。 */
  blank: string;
  /** 選択肢が無いとき(select エディタ、列フィルター)。既定 `候補がありません`、英語 `No options`。 */
  noOptions: string;
  // ── 表の本体と見出し ──
  /** 行が 0 件のとき(prop `noRowsText` を渡せばそちら)。既定 `表示する行がありません`、英語 `No rows to show`。 */
  noRows: string;
  /** 絞り込みで行が 0 件のとき(prop `noMatchingRowsText` を渡せばそちら)。既定 `一致する行がありません`、英語 `No matching rows`。 */
  noMatchingRows: string;
  /** 見出しのチェックボックスの読み上げの名前。既定 `すべての行を選択`、英語 `Select all rows`。 */
  selectAllRows: string;
  /** 行のチェックボックスの読み上げの名前(`{row}` = 行番号)。既定 `行 {row} を選択`、英語 `Select row {row}`。 */
  selectRow: GridLocaleTextTemplate<{ row: number }>;
  /** 見出しの並び替えの印のツールチップ。既定 `昇順で並び替え中`、英語 `Sorted ascending`。 */
  sortedAscending: string;
  /** 見出しの並び替えの印のツールチップ。既定 `降順で並び替え中`、英語 `Sorted descending`。 */
  sortedDescending: string;
  /** 複数の列で並べたときの優先度(上の 2 つの後ろに付く)。既定 ` (優先度 {priority})`、英語 ` (priority {priority})`。 */
  sortPriority: GridLocaleTextTemplate<{ priority: number }>;
  /** 見出しの絞り込みの印のツールチップ。既定 `フィルター適用中`、英語 `Filtered`。 */
  columnFiltered: string;
  /** 見出しのつまみのツールチップ。既定 `ドラッグで列を移動`、英語 `Drag to move the column`。 */
  dragColumn: string;
  /** 見出しの ⋮ のツールチップ。既定 `列メニュー`、英語 `Column menu`。 */
  columnMenu: string;
  /** 見出しの ⋮ の読み上げの名前。既定 `{column} の列メニュー`、英語 `Column menu for {column}`。 */
  columnMenuFor: GridLocaleTextTemplate<{ column: string }>;
  /** 展開のボタン(閉じているとき)の読み上げの名前(`{row}` = 行番号)。既定 `行 {row} の詳細を開く`、英語 `Show details for row {row}`。 */
  showDetails: GridLocaleTextTemplate<{ row: number }>;
  /** 展開のボタン(開いているとき)の読み上げの名前(`{row}` = 行番号)。既定 `行 {row} の詳細を閉じる`、英語 `Hide details for row {row}`。 */
  hideDetails: GridLocaleTextTemplate<{ row: number }>;
  /** グループ行の ▸ の読み上げの名前。既定 `{group} を展開`、英語 `Expand {group}`。 */
  expandGroup: GridLocaleTextTemplate<{ group: string }>;
  /** グループ行の ▾ の読み上げの名前。既定 `{group} を折りたたみ`、英語 `Collapse {group}`。 */
  collapseGroup: GridLocaleTextTemplate<{ group: string }>;
  /** グループ行の件数(`{count}` は桁区切りした文字)。既定 `({count}件)`、英語は数で変わる(関数)。 */
  groupRowCount: GridLocaleTextTemplate<{ count: string }>;
  /** セルのエディタの読み上げの名前。既定 `{column} を編集`、英語 `Edit {column}`。 */
  editCell: GridLocaleTextTemplate<{ column: string }>;
  /** `imeDirectInput` の入力受けの読み上げの名前。既定 `セルへの入力`、英語 `Cell input`。 */
  cellInput: string;
  /** 列の幅を自動調整している間。既定 `列幅を計算中…`、英語 `Sizing columns…`。 */
  sizingColumns: string;
  /** 大きな表で検索欄の文字を当てている間。既定 `適用中 {percent}%`、英語 `Filtering {percent}%`。 */
  applyingFilter: GridLocaleTextTemplate<{ percent: number }>;
  /** 行を動かすハンドルのツールチップ。既定 `ドラッグで行を移動`、英語 `Drag to move the row`。 */
  dragRow: string;
  /** 行を動かせないときのハンドルのツールチップ。既定 `ソート / フィルター適用中は行を並び替えできません`、英語 `Rows can't be moved while the table is sorted or filtered`。 */
  dragRowDisabled: string;
  /** 差分の表示で削除の行を出している間(`showRemoved`)のハンドルのツールチップ。既定 `削除した行を表示している間は行を並び替えできません`、英語 `Rows can't be moved while removed rows are shown`。1.13.0 から。 */
  dragRowDisabledRemoved: string;
  /** 行を動かしているときの影の文字(先頭の列が空のとき)。既定 `行 {row}`、英語 `Row {row}`。 */
  dragRowLabel: GridLocaleTextTemplate<{ row: number }>;
  /** スクロールの吹き出しの行番号(`{row}` は桁区切りした文字)。既定 `行 {row}`、英語 `Row {row}`。 */
  scrollHintRow: GridLocaleTextTemplate<{ row: string }>;
  /** スクロールバーの溝を指したときの行番号。既定 `行 {row} へ`、英語 `Go to row {row}`。 */
  scrollHintJump: GridLocaleTextTemplate<{ row: string }>;
  /** スクロールバーの溝を指したときの行番号と補足(`scrollHint` の `hintColumn` / `renderHint`)の間の区切り。既定 `・`、英語 `·`。 */
  scrollHintJumpSeparator: string;
  /** スクロールのものさしの 1 万の倍数の目盛り(`{value}` = 万の数、`{full}` = 桁区切りした元の数)。既定 `{value}万`、英語 `{full}`。 */
  scrollHintTenThousands: GridLocaleTextTemplate<{ value: string; full: string }>;
  // ── 列メニュー ──
  /** 列メニューの「フィルター…」。既定 `フィルター…`、英語 `Filter…`。 */
  menuFilter: string;
  /** 列メニューの昇順。既定 `昇順で並び替え`、英語 `Sort ascending`。 */
  menuSortAscending: string;
  /** 列メニューの降順。既定 `降順で並び替え`、英語 `Sort descending`。 */
  menuSortDescending: string;
  /** 列メニューの並び替えの管理。既定 `並び替えを管理…`、英語 `Manage sorting…`。 */
  menuManageSort: string;
  /** 列メニューのフィルターの管理。既定 `フィルターを管理…`、英語 `Manage filters…`。 */
  menuManageFilters: string;
  /** 列メニューのグループ化。既定 `この列でグループ化`、英語 `Group by this column`。 */
  menuGroupBy: string;
  /** 列メニューのグループ化を外す。既定 `グループ化を外す`、英語 `Ungroup`。 */
  menuUngroup: string;
  /** 列メニューの固定。既定 `列の固定`、英語 `Pin column`。 */
  menuPin: string;
  /** 固定の小メニューの「固定しない」。既定 `固定しない`、英語 `No pin`。 */
  menuPinNone: string;
  /** 固定の小メニューの左。既定 `左に固定`、英語 `Pin left`。 */
  menuPinLeft: string;
  /** 固定の小メニューの右。既定 `右に固定`、英語 `Pin right`。 */
  menuPinRight: string;
  /** `onColumnsChange` が無いときの固定のツールチップ。既定 `この表では列の固定を変えられません`、英語 `Pinning can't be changed in this grid.`。 */
  menuPinUnavailable: string;
  /** 列メニューの幅の自動調整。既定 `この列の幅を自動調整`、英語 `Autosize this column`。 */
  menuAutosize: string;
  /** 列メニューのすべての列の幅の自動調整。既定 `すべての列の幅を自動調整`、英語 `Autosize all columns`。 */
  menuAutosizeAll: string;
  /** 列メニューの「列の表示」(ツールパネルの列を開く)。既定 `列の表示`、英語 `Choose columns`。 */
  menuColumns: string;
  /** 列メニューの列のリセット。既定 `列のリセット`、英語 `Reset columns`。 */
  menuResetColumns: string;
  /** 列のリセットのツールチップ(列メニューとツールパネル)。既定 `すべての列の幅・固定・表示・並び順・グループ化を初期状態に戻します`、英語 `Restores the width, pinning, visibility, order and grouping of all columns.`。 */
  resetColumnsHint: string;
  /** `onColumnsChange` が無いときの列のリセットのツールチップ。既定 `この表では列をリセットできません`、英語 `Columns can't be reset in this grid.`。 */
  menuResetUnavailable: string;
  // ── ツールパネル ──
  /** ツールパネルのタブ。既定 `フィルター`、英語 `Filters`。 */
  toolPanelFilters: string;
  /** ツールパネルのタブ。既定 `並び替え`、英語 `Sort`。 */
  toolPanelSort: string;
  /** ツールパネルのタブ。既定 `列`、英語 `Columns`。 */
  toolPanelColumns: string;
  /** ツールパネル(ダイアログ)の読み上げの名前(1.1.0 から)。既定 `ツールパネル`、英語 `Tool panel`。 */
  toolPanelLabel: string;
  /** 列のタブの見出し。既定 `左固定`、英語 `Pinned left`。 */
  columnsPinnedLeft: string;
  /** 列のタブの見出し。既定 `固定なし`、英語 `Not pinned`。 */
  columnsUnpinned: string;
  /** 列のタブの見出し。既定 `右固定`、英語 `Pinned right`。 */
  columnsPinnedRight: string;
  /** 列のタブのすべてのチェック(すべて表示のとき)。既定 `すべての列を非表示(先頭の列は残ります)`、英語 `Hide all columns (the first one stays)`。 */
  columnsHideAll: string;
  /** 列のタブのすべてのチェック。既定 `すべての列を表示`、英語 `Show all columns`。 */
  columnsShowAll: string;
  /** 列のタブのつまみのツールチップ。既定 `ドラッグして並べ替え`、英語 `Drag to reorder`。 */
  columnsDragToReorder: string;
  /** 列のタブのつまみのツールチップ(固定の区分があるとき)。既定 `ドラッグして並べ替え(同じセクション内のみ)`、英語 `Drag to reorder (within the same section)`。 */
  columnsDragWithinSection: string;
  /** `onColumnsChange` が無いときのつまみのツールチップ。既定 `この表では列を並べ替えられません`、英語 `Columns can't be reordered in this grid.`。 */
  columnsReorderUnavailable: string;
  /** 列のタブで検索している間のつまみのツールチップ。既定 `検索中は並べ替えできません`、英語 `Columns can't be reordered while searching.`。 */
  columnsReorderWhileSearching: string;
  /** グループ化している列のツールチップ。既定 `グループ化している列です(値は自動グループ列に出ます)`、英語 `This column is grouped. Its values appear in the group column.`。 */
  columnsGroupedHint: string;
  /** 列のタブの列のグループ(`columnGroups`)の見出しのツールチップ。既定 `{group} の列をまとめて表示 / 非表示`、英語 `Show or hide the columns in {group}`。 */
  columnsToggleGroup: GridLocaleTextTemplate<{ group: string }>;
  /** 列のタブのグループに入っている列のつまみのツールチップ。既定 `ドラッグして並べ替え(同じグループ内のみ)`、英語 `Drag to reorder (within the same group)`。 */
  columnsDragWithinGroup: string;
  /** グループ化している列の名前(列のタブ、フィルターを足す列の一覧)。既定 `{column}(グループ化中)`、英語 `{column} (grouped)`。 */
  groupedColumnTitle: GridLocaleTextTemplate<{ column: string }>;
  /** 列のタブの検索欄。既定 `検索...`、英語 `Search…`。 */
  columnsSearchPlaceholder: string;
  /** 列のタブの検索で 0 件のとき。既定 `該当する列がありません`、英語 `No matching columns`。 */
  columnsNoMatches: string;
  /** 列のタブのリセットのボタン。既定 `すべての列を初期状態に戻す`、英語 `Reset all columns`。 */
  columnsReset: string;
  /** `onColumnsChange` が無いときの列のタブのツールチップ。既定 `この表では列の表示/非表示とリセットは使えません`、英語 `Showing, hiding and resetting columns isn't available in this grid.`。 */
  columnsUnavailable: string;
  /** フィルターのタブの検索欄の文字の行。既定 `グローバルフィルター`、英語 `Global filter`。 */
  globalFilterTitle: string;
  /** フィルターのタブの検索欄の文字の要約。既定 `"{text}" を含む行`、英語 `Rows containing "{text}"`。 */
  globalFilterRows: GridLocaleTextTemplate<{ text: string }>;
  /** フィルターのタブの検索欄の文字の ×。既定 `グローバルフィルターをクリア`、英語 `Clear the global filter`。 */
  clearGlobalFilterTitle: string;
  /** フィルターのタブで列の絞り込みが無いとき。既定 `適用中の列フィルターはありません`、英語 `No column filters`。 */
  noColumnFilters: string;
  /** フィルターのタブの「追加」の読み上げの名前。既定 `フィルターを追加する列を選択`、英語 `Choose a column to filter`。 */
  addFilterLabel: string;
  /** フィルターのタブの「追加」。既定 `+ フィルターを追加…`、英語 `+ Add filter…`。 */
  addFilter: string;
  /** フィルターのタブで足せる列が無いとき。既定 `+ 追加できる列がありません`、英語 `+ No columns to add`。 */
  addFilterNone: string;
  /** 並び替えのタブで並び替えが無いとき。既定 `並び替えは設定されていません`、英語 `No sorting`。 */
  sortPanelEmpty: string;
  /** 並び替えのタブのつまみのツールチップ。既定 `ドラッグして優先順位を変更`、英語 `Drag to change the priority`。 */
  sortPanelDrag: string;
  /** 並び替えが無効のときのツールチップ。既定 `並び替えが無効です`、英語 `Sorting is turned off`。 */
  sortPanelDisabled: string;
  /** 並び替えのレベルが 1 つのときのつまみのツールチップ。既定 `レベルが 2 件以上のとき並べ替えできます`、英語 `Add a second level to reorder`。 */
  sortPanelNeedsTwo: string;
  /** 並び替えのタブの昇順のボタンのツールチップと読み上げの名前。既定 `昇順`、英語 `Ascending`。 */
  sortPanelAscending: string;
  /** 並び替えのタブの昇順のボタンに見せる文字(前に ↑ が付く。列の選択の幅を取りすぎないよう短く)。既定 `昇順`、英語 `Asc`。 */
  sortPanelAscendingShort: string;
  /** 並び替えのタブの降順のボタンのツールチップと読み上げの名前。既定 `降順`、英語 `Descending`。 */
  sortPanelDescending: string;
  /** 並び替えのタブの降順のボタンに見せる文字(前に ↓ が付く)。既定 `降順`、英語 `Desc`。 */
  sortPanelDescendingShort: string;
  /** 並び替えのレベルの ×。既定 `このレベルを削除`、英語 `Remove this level`。 */
  sortPanelRemove: string;
  /** 足せる列が無いときのツールチップ。既定 `すべての列が並び替えに使われています`、英語 `All columns are already used`。 */
  sortPanelAllUsed: string;
  /** 「基準を追加」のツールチップ。既定 `並び替えの基準を追加します`、英語 `Add a sort level`。 */
  sortPanelAddHint: string;
  /** 「基準を追加」のボタン。既定 `＋ 基準を追加`、英語 `+ Add level`。 */
  sortPanelAdd: string;
  /** 「すべてクリア」のツールチップ。既定 `すべての並び替えを解除します`、英語 `Remove all sorting`。 */
  sortPanelClearHint: string;
  /** 並び替えが無効のときの列の選択のツールチップ。既定 `並び替えが無効のため編集できません`、英語 `Sorting is turned off, so it can't be changed`。 */
  sortPanelReadOnly: string;
  // ── フィルターのチップと要約 ──
  /** 隠した列のフィルターの印。既定 `(非表示列)`、英語 ` (hidden)`(見出しのすぐ後ろにつなぐので先頭に空白)。 */
  filterHiddenColumn: string;
  /** グループ化している列のフィルターの印。既定 `(グループ化中)`、英語 ` (grouped)`(先頭に空白)。 */
  filterGroupedColumn: string;
  /** 隠した列のフィルターのツールチップ。既定 `非表示列のためジャンプ編集できません(× でクリアは可能)`、英語 `This column is hidden, so its filter can't be opened here. You can still clear it with ×.`。 */
  filterJumpUnavailable: string;
  /** グループ化している列のフィルターのツールチップ。既定 `グループの列の見出しの下で編集`、英語 `Opens under the group column header`。 */
  filterEditUnderGroup: string;
  /** フィルターのチップのツールチップ。既定 `この列へジャンプして編集`、英語 `Go to this column to edit`。 */
  filterJump: string;
  /** フィルターのチップの読み上げの名前の後半(前半は見えている列名と条件。1.0.2 から。1.0.1 まではこの文だけが名前)と、フィルターの管理の ✎ の読み上げの名前。既定 `{column} のフィルターを編集`、英語 `Edit the filter on {column}`。 */
  filterEditFor: GridLocaleTextTemplate<{ column: string }>;
  /** フィルターのチップの × のツールチップ。既定 `この列のフィルターをクリア`、英語 `Clear this column's filter`。 */
  filterClear: string;
  /** フィルターのチップの × の読み上げの名前。既定 `{column} のフィルターをクリア`、英語 `Clear the filter on {column}`。 */
  filterClearFor: GridLocaleTextTemplate<{ column: string }>;
  /** 条件の無いフィルターの要約。既定 `フィルターなし`、英語 `No filter`。 */
  filterNone: string;
  /** `custom` のフィルターの要約(値が文字でないとき)。既定 `カスタム条件`、英語 `Custom filter`。 */
  filterCustom: string;
  /** 値の選択の要約(除外。3 件以上か 0 件。`filterExcludedValues` を変えずにこのキーだけを変えた表では 1〜2 件も)。既定 `{count} 件を除外`、英語は数で変わる(関数)。 */
  filterExcluded: GridLocaleTextTemplate<{ count: number }>;
  /** 値の選択の要約(除外。1〜2 件は値を並べる)。既定 `{values} を除外`、英語 `Excluding {values}`。 */
  filterExcludedValues: GridLocaleTextTemplate<{ values: string }>;
  /** 値の選択の要約(3 件以上)。既定 `{count} 件を選択`、英語 `{count} selected`。 */
  filterSelected: GridLocaleTextTemplate<{ count: number }>;
  /** `select` のフィルターの要約。既定 `"{value}" に一致`、英語 `Is "{value}"`。 */
  filterMatches: GridLocaleTextTemplate<{ value: string }>;
  /** 条件と値の選択の両方があるときの要約。既定 `{condition} かつ {set}`、英語 `{condition} and {set}`。 */
  filterBoth: GridLocaleTextTemplate<{ condition: string; set: string }>;
  /** 列フィルターの「現在値」が無いとき。既定 `（なし）`、英語 `(none)`。 */
  filterCurrentNone: string;
  /** 列フィルターの「現在値」(値の選択・除外)。既定 `{count}件を除外中`、英語は数で変わる(関数)。 */
  filterCurrentExcluded: GridLocaleTextTemplate<{ count: number }>;
  /** 列フィルターの「現在値」(値の選択)。既定 `{count}件を選択中`、英語 `{count} selected`。 */
  filterCurrentSelected: GridLocaleTextTemplate<{ count: number }>;
  /** 見出しのフィルター欄の読み上げの名前。既定 `{column} のフィルター`、英語 `{column} filter`。1.17.0 から。 */
  headerFilterLabel: GridLocaleTextTemplate<{ column: string }>;
  /** 見出しのフィルター欄の条件のボタン(`operators: true`)の読み上げの名前。既定 `{column} の条件の種類`、英語 `{column} condition type`。1.17.0 から。 */
  headerFilterOperator: GridLocaleTextTemplate<{ column: string }>;
  /** 見出しのフィルター欄の ×。既定 `{column} の条件を消す`、英語 `Clear the {column} condition`。1.17.0 から。 */
  headerFilterClear: GridLocaleTextTemplate<{ column: string }>;
  /** 見出しのフィルター欄で読めない数の式。既定 `数の条件として読めません(例: >1000、10..50、!=0)`、英語 `Not a number condition (e.g. >1000, 10..50, !=0)`。1.17.0 から。 */
  headerFilterInvalidNumber: string;
  /** 見出しのフィルター欄で読めない日付の式。既定 `日付の条件として読めません(例: >=12/1、12/1..12/31)`、英語 `Not a date condition (e.g. >=12/1, 12/1..12/31)`。1.17.0 から。 */
  headerFilterInvalidDate: string;
  /** 見出しのフィルター欄(文字)の入力欄。既定 `含む…`、英語 `Contains…`。1.17.0 から。 */
  headerFilterPlaceholderText: string;
  /** 見出しのフィルター欄(数)の入力欄。既定 `例: >1000`、英語 `e.g. >1000`。1.17.0 から。 */
  headerFilterPlaceholderNumber: string;
  /** 見出しのフィルター欄(日付)の入力欄。既定 `例: >=12/1`、英語 `e.g. >=12/1`。1.17.0 から。 */
  headerFilterPlaceholderDate: string;
  /** 見出しのフィルター欄で「範囲」を選んだときの入力欄(数)。既定 `例: 10..50`、英語 `e.g. 10..50`。1.17.0 から。 */
  headerFilterPlaceholderNumberRange: string;
  /** 見出しのフィルター欄で「範囲」を選んだときの入力欄(日付)。既定 `例: 12/1..12/31`、英語 `e.g. 12/1..12/31`。1.17.0 から。 */
  headerFilterPlaceholderDateRange: string;
  /** 見出しのフィルター欄で条件を選んだときの入力欄。既定 `値`、英語 `Value`。1.17.0 から。 */
  headerFilterPlaceholderValue: string;
  /** 見出しのフィルター欄(選ぶ型の列)で値を選んでいないとき。既定 `すべて`、英語 `All`。1.17.0 から。 */
  headerFilterAll: string;
  /** 見出しのフィルター欄(選ぶ型の列)で選んだ値の数。既定 `{count} 件`、英語 `{count} selected`。1.17.0 から。 */
  headerFilterSelected: GridLocaleTextTemplate<{ count: number }>;
  // ── 条件(要約と列フィルター) ──
  /** 条件の要約。既定 `{value} 以上`、英語 `≥ {value}`。 */
  conditionGreaterThanOrEqual: GridLocaleTextTemplate<{ value: string }>;
  /** 条件の要約。既定 `{value} より大きい`、英語 `> {value}`。 */
  conditionGreaterThan: GridLocaleTextTemplate<{ value: string }>;
  /** 条件の要約。既定 `{value} 以下`、英語 `≤ {value}`。 */
  conditionLessThanOrEqual: GridLocaleTextTemplate<{ value: string }>;
  /** 条件の要約。既定 `{value} 未満`、英語 `< {value}`。 */
  conditionLessThan: GridLocaleTextTemplate<{ value: string }>;
  /** 条件の要約(文字の列では `{value}` に引用符が付く)。既定 `{value} に等しい`、英語 `= {value}`。 */
  conditionEquals: GridLocaleTextTemplate<{ value: string }>;
  /** 条件の要約。既定 `{value} に等しくない`、英語 `≠ {value}`。 */
  conditionNotEquals: GridLocaleTextTemplate<{ value: string }>;
  /** 範囲の条件の要約。既定 `{min} 〜 {max}`、英語 `{min} – {max}`。 */
  conditionRange: GridLocaleTextTemplate<{ min: string; max: string }>;
  /** 日付の条件の要約。既定 `{value} 以降`、英語 `On or after {value}`。 */
  conditionOnOrAfter: GridLocaleTextTemplate<{ value: string }>;
  /** 日付の条件の要約。既定 `{value} 以前`、英語 `On or before {value}`。 */
  conditionOnOrBefore: GridLocaleTextTemplate<{ value: string }>;
  /** 文字の条件の要約。既定 `"{value}" を含む`、英語 `Contains "{value}"`。 */
  conditionContains: GridLocaleTextTemplate<{ value: string }>;
  /** 文字の条件の要約。既定 `"{value}" で始まる`、英語 `Starts with "{value}"`。 */
  conditionStartsWith: GridLocaleTextTemplate<{ value: string }>;
  /** 文字の条件の要約。既定 `"{value}" で終わる`、英語 `Ends with "{value}"`。 */
  conditionEndsWith: GridLocaleTextTemplate<{ value: string }>;
  /** 空白の条件の要約。既定 `(空白)`、英語 `(Blank)`。 */
  conditionBlank: string;
  /** 空白でない条件の要約。既定 `(空白でない)`、英語 `(Not blank)`。 */
  conditionNotBlank: string;
  /** 2 つの条件(`filterConditions: 2`)を「かつ」でつないだ要約。既定 `{first} かつ {second}`、英語 `{first} and {second}`。1.17.0 から。 */
  conditionAnd: GridLocaleTextTemplate<{ first: string; second: string }>;
  /** 2 つの条件を「または」でつないだ要約。既定 `{first} または {second}`、英語 `{first} or {second}`。1.17.0 から。 */
  conditionOr: GridLocaleTextTemplate<{ first: string; second: string }>;
  /** 「または」でつないだ 2 つの条件と選んだ値の両方があるときの、2 つの条件の括り。既定 `({condition})`、英語 `({condition})`。1.17.0 から。 */
  conditionGrouped: GridLocaleTextTemplate<{ condition: string }>;
  /** 日付の組み込みのプリセット。既定 `今日`、英語 `Today`。 */
  datePresetToday: string;
  /** 日付の組み込みのプリセット。既定 `今月`、英語 `This month`。 */
  datePresetThisMonth: string;
  /** 日付の組み込みのプリセット。既定 `過去 30 日`、英語 `Last 30 days`。 */
  datePresetLast30Days: string;
  /** 列フィルターの演算子。既定 `に等しい`、英語 `Equals`。 */
  operatorEquals: string;
  /** 列フィルターの演算子。既定 `に等しくない`、英語 `Does not equal`。 */
  operatorNotEquals: string;
  /** 列フィルターの演算子。既定 `以上`、英語 `Greater than or equal to`。 */
  operatorGreaterThanOrEqual: string;
  /** 列フィルターの演算子。既定 `より大きい`、英語 `Greater than`。 */
  operatorGreaterThan: string;
  /** 列フィルターの演算子。既定 `以下`、英語 `Less than or equal to`。 */
  operatorLessThanOrEqual: string;
  /** 列フィルターの演算子。既定 `未満`、英語 `Less than`。 */
  operatorLessThan: string;
  /** 列フィルターの演算子。既定 `範囲`、英語 `Between`。 */
  operatorBetween: string;
  /** 列フィルターの演算子。既定 `を含む`、英語 `Contains`。 */
  operatorContains: string;
  /** 列フィルターの演算子。既定 `で始まる`、英語 `Starts with`。 */
  operatorStartsWith: string;
  /** 列フィルターの演算子。既定 `で終わる`、英語 `Ends with`。 */
  operatorEndsWith: string;
  /** 列フィルターの演算子。既定 `以降`、英語 `On or after`。 */
  operatorOnOrAfter: string;
  /** 列フィルターの演算子。既定 `以前`、英語 `On or before`。 */
  operatorOnOrBefore: string;
  /** 列フィルターの演算子。既定 `空白`、英語 `Blank`。 */
  operatorBlank: string;
  /** 列フィルターの演算子。既定 `空白でない`、英語 `Not blank`。 */
  operatorNotBlank: string;
  // ── 列フィルター ──
  /** 列フィルターの見出し。既定 `列フィルター: {column}`、英語 `Filter: {column}`。 */
  filterTitle: GridLocaleTextTemplate<{ column: string }>;
  /** 大きな列の候補を集めている間。既定 `候補を収集中… {percent}%`、英語 `Collecting values… {percent}%`。 */
  filterCollecting: GridLocaleTextTemplate<{ percent: number }>;
  /** `getFilterOptions` を待っている間。既定 `候補を取得中…`、英語 `Loading values…`。 */
  filterOptionsLoading: string;
  /** 同上(条件と値の両方がある列の短い表示)。既定 `取得中…`、英語 `Loading…`。 */
  filterOptionsLoadingShort: string;
  /** `getFilterOptions` が失敗したとき。既定 `候補の取得に失敗しました`、英語 `Couldn't load the values`。 */
  filterOptionsFailed: string;
  /** 同上(短い表示)。既定 `取得失敗`、英語 `Failed`。 */
  filterOptionsFailedShort: string;
  /** 候補が多くて途中までのとき。既定 `（先頭のみ・打ち切り）`、英語 `(first values only)`。 */
  filterOptionsTruncated: string;
  /** 値の一覧の検索欄。既定 `検索（Enter で確定）`、英語 `Search (Enter to apply)`。 */
  filterSearchPlaceholder: string;
  /** 値の一覧の「すべて選択」。既定 `（すべて選択）`、英語 `(Select all)`。 */
  filterSelectAll: string;
  /** 値の一覧で検索しているときの「すべて選択」。既定 `（検索結果をすべて選択）`、英語 `(Select all results)`。 */
  filterSelectAllResults: string;
  /** serverSide で候補が無いとき。既定 `候補が未指定です（serverSide では列に filterOptions などの候補供給が必要）`、英語 `No values. With serverSide, give the column filterOptions or another source of values.`。 */
  filterNoOptionsSource: string;
  /** 値の一覧の検索で 0 件のとき。既定 `一致する候補がありません`、英語 `No matching values`。 */
  filterNoMatches: string;
  /** 値の一覧の選んだ数。既定 `選択中: {selected} / {total} 件`、英語 `Selected {selected} of {total}`。 */
  filterSelectedCount: GridLocaleTextTemplate<{ selected: number; total: number }>;
  /** 値の一覧で検索しているときの表示中の数。既定 `（表示中 {count} 件）`、英語 ` ({count} shown)`。 */
  filterShownCount: GridLocaleTextTemplate<{ count: number }>;
  /** 値の見出しの件数(検索しているとき)。既定 `一致 {count} 件`、英語は数で変わる(関数)。 */
  filterMatchCount: GridLocaleTextTemplate<{ count: number }>;
  /** 値の見出しの件数。既定 `全 {count} 件`、英語 `{count} total`。 */
  filterTotalCount: GridLocaleTextTemplate<{ count: number }>;
  /** `select` のフィルターの候補の数。既定 `候補数: {count}`、英語 `Values: {count}`。 */
  filterOptionCount: GridLocaleTextTemplate<{ count: number }>;
  /** `select` のフィルターの「すべて」。既定 `（すべて）`、英語 `(All)`。 */
  filterAll: string;
  /** 条件と値の両方がある列の見出し。既定 `条件`、英語 `Condition`。 */
  filterConditionSection: string;
  /** 条件と値の両方がある列の見出し。既定 `値`、英語 `Values`。 */
  filterValuesSection: string;
  /** 演算子の選択の読み上げの名前。既定 `条件の演算子`、英語 `Operator`。 */
  filterOperator: string;
  /** 条件の値の入力欄の読み上げの名前。既定 `条件の値`、英語 `Value`。 */
  filterValue: string;
  /** 条件の値の入力欄の placeholder。既定 `値`、英語 `Value`。 */
  filterValuePlaceholder: string;
  /** 範囲の下限。既定 `下限`、英語 `Min`。 */
  filterMin: string;
  /** 範囲の上限。既定 `上限`、英語 `Max`。 */
  filterMax: string;
  /** 範囲の下限と上限の間の印。既定 `〜`、英語 `–`。 */
  filterRangeSeparator: string;
  /** 空白の演算子を選んだとき。既定 `この演算子は値入力を使いません`、英語 `This operator doesn't take a value`。 */
  filterNoValue: string;
  /** 日付の入力欄の読み上げの名前。既定 `条件の日付`、英語 `Date`。 */
  filterDate: string;
  /** 日付の範囲の始まり。既定 `開始日`、英語 `Start date`。 */
  filterStartDate: string;
  /** 日付の範囲の終わり。既定 `終了日`、英語 `End date`。 */
  filterEndDate: string;
  /** 文字のフィルターの入力欄。既定 `部分一致で絞り込み`、英語 `Contains…`。 */
  filterTextPlaceholder: string;
  /** 文字のフィルターの説明。既定 `部分一致検索です`、英語 `Matches text anywhere in the value`。 */
  filterTextHint: string;
  /** 列フィルターの今の値。既定 `現在値: {value}`、英語 `Current: {value}`。 */
  filterCurrentValue: GridLocaleTextTemplate<{ value: string }>;
  /** 列フィルターで 2 つ目の条件を足すボタン(`filterConditions: 2`)。既定 `＋ 条件を追加`、英語 `+ Add condition`。1.17.0 から。 */
  filterAddCondition: string;
  /** 列フィルターの 2 つ目の条件の ×。既定 `条件を消す`、英語 `Remove condition`。1.17.0 から。 */
  filterRemoveCondition: string;
  /** 列フィルターの「かつ」「または」の切り替えの読み上げの名前。既定 `条件のつなぎ方`、英語 `Join conditions with`。1.17.0 から。 */
  filterJoin: string;
  /** 列フィルターの 2 つの条件を「かつ」でつなぐボタン。既定 `かつ(AND)`、英語 `AND`。1.17.0 から。 */
  filterJoinAnd: string;
  /** 列フィルターの 2 つの条件を「または」でつなぐボタン。既定 `または(OR)`、英語 `OR`。1.17.0 から。 */
  filterJoinOr: string;
  /** 列フィルターの 2 つ目の条件の読み上げの名前。既定 `2 つ目の条件`、英語 `Second condition`。1.17.0 から。 */
  filterSecondCondition: string;
  /** 日付の値の一覧の ▸。既定 `展開する`、英語 `Expand`。 */
  treeExpand: string;
  /** 日付の値の一覧の ▾。既定 `折りたたむ`、英語 `Collapse`。 */
  treeCollapse: string;
  /** 日付の値の一覧の年。既定 `{year} 年`、英語 `{year}`。 */
  dateTreeYear: GridLocaleTextTemplate<{ year: number }>;
  /** 日付の値の一覧の月(`{month}` = 1〜12)。既定 `{month} 月`、英語は数で変わる(関数)。 */
  dateTreeMonth: GridLocaleTextTemplate<{ month: number }>;
  /** 日付の値の一覧の日。既定 `{day} 日`、英語 `{day}`。 */
  dateTreeDay: GridLocaleTextTemplate<{ day: number }>;
  // ── 日付のカレンダー ──
  /** 曜日(日曜から 7 つ)。既定 `日 月 火 水 木 金 土`、英語 `Su Mo Tu We Th Fr Sa`。 */
  calendarWeekdays: readonly string[];
  /** 月を選ぶ画面の月(1 月から 12 個)。既定 `1月 2月 3月 4月 5月 6月 7月 8月 9月 10月 11月 12月`、英語 `Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec`。 */
  calendarMonths: readonly string[];
  /** 日を選ぶ画面の見出し(`{month}` = 1〜12)。既定 `{year}年 {month}月`、英語は数で変わる(関数)。 */
  calendarTitle: GridLocaleTextTemplate<{ year: number; month: number }>;
  /** 月を選ぶ画面の見出し。既定 `{year}年`、英語 `{year}`。 */
  calendarYear: GridLocaleTextTemplate<{ year: number }>;
  /** カレンダーのボタン。既定 `カレンダーを開く`、英語 `Open calendar`。 */
  calendarOpen: string;
  /** カレンダーのボタン(開いているとき)。既定 `カレンダーを閉じる`、英語 `Close calendar`。 */
  calendarClose: string;
  /** カレンダーの前へ。既定 `前へ`、英語 `Previous`。 */
  calendarPrevious: string;
  /** カレンダーの次へ。既定 `次へ`、英語 `Next`。 */
  calendarNext: string;
  /** カレンダーの見出しのボタン。既定 `表示単位を切り替える`、英語 `Change view`。 */
  calendarChangeView: string;
  /** カレンダーの戻る。既定 `← 戻る`、英語 `← Back`。 */
  calendarBack: string;
  /** カレンダーの今日。既定 `今日`、英語 `Today`。 */
  calendarToday: string;
  // ── セル内検索とフィル ──
  /** 検索のバーの読み上げの名前。既定 `セル内検索`、英語 `Find in cells`。 */
  findLabel: string;
  /** 検索の入力欄の placeholder。既定 `検索`、英語 `Find`。 */
  findPlaceholder: string;
  /** 検索の入力欄の読み上げの名前。既定 `検索文字列`、英語 `Search text`。 */
  findInput: string;
  /** 検索している間。既定 `検索中…`、英語 `Searching…`。 */
  findSearching: string;
  /** 検索で 0 件のとき。既定 `0 件`、英語 `No results`。 */
  findNoResults: string;
  /** 検索の ↑ の読み上げの名前。既定 `前のヒットへ`、英語 `Previous match`。 */
  findPrevious: string;
  /** 検索の ↑ のツールチップ。既定 `前へ(Shift+Enter)`、英語 `Previous (Shift+Enter)`。 */
  findPreviousHint: string;
  /** 検索の ↓ の読み上げの名前。既定 `次のヒットへ`、英語 `Next match`。 */
  findNext: string;
  /** 検索の ↓ のツールチップ。既定 `次へ(Enter)`、英語 `Next (Enter)`。 */
  findNextHint: string;
  /** 検索の × の読み上げの名前。既定 `検索を閉じる`、英語 `Close find`。 */
  findClose: string;
  /** 検索の × のツールチップ。既定 `閉じる(Esc)`、英語 `Close (Esc)`。 */
  findCloseHint: string;
  /** 置換の段を開く ▸ の読み上げの名前。既定 `置換の欄を開く`、英語 `Show replace`。 */
  findReplaceShow: string;
  /** 置換の段を閉じる ▸ の読み上げの名前。既定 `置換の欄を閉じる`、英語 `Hide replace`。 */
  findReplaceHide: string;
  /** 置換の段を開く ▸ のツールチップ。既定 `置換(Ctrl+H)`、英語 `Replace (Ctrl+H)`。 */
  findReplaceToggleHint: string;
  /** 置換後の入力欄の placeholder。既定 `置換後`、英語 `Replace`。 */
  findReplacePlaceholder: string;
  /** 置換後の入力欄の読み上げの名前。既定 `置換後の文字`、英語 `Replacement text`。 */
  findReplaceInput: string;
  /** 置換のボタン。既定 `置換`、英語 `Replace`。 */
  findReplace: string;
  /** 置換のボタンのツールチップ。既定 `今の当たりを置換して次へ(Enter)`、英語 `Replace this match and go to the next (Enter)`。 */
  findReplaceHint: string;
  /** すべて置換のボタン。既定 `すべて置換`、英語 `Replace all`。 */
  findReplaceAll: string;
  /** 「選んだ範囲だけ」のチェックボックス。既定 `選んだ範囲だけ`、英語 `In selection`。 */
  findInSelection: string;
  /** すべて置換の途中。既定 `置換中…`、英語 `Replacing…`。 */
  findReplacing: string;
  /** 置換の結果(飛ばしたセルが無いとき。`{replaced}` = 置換した数)。既定 `{replaced} 件を置換しました`、英語 `Replaced {replaced}`。 */
  findReplaced: GridLocaleTextTemplate<{ replaced: number }>;
  /** 置換の結果(飛ばしたセルがあるとき)。既定 `{replaced} 件を置換、{skipped} 件は置換できないため飛ばしました`、英語 `Replaced {replaced}, skipped {skipped} that cannot be replaced`。 */
  findReplacedSkipped: GridLocaleTextTemplate<{ replaced: number; skipped: number }>;
  /** すべて置換で当たりが無かったとき。既定 `置換するものがありません`、英語 `Nothing to replace`。 */
  findReplaceNothing: string;
  /** 今の当たりのセルを飛ばしたとき(変更できないセル)。既定 `このセルは変更できないため飛ばしました`、英語 `Skipped: this cell cannot be changed`。 */
  findReplaceCellSkipped: string;
  /** 今の当たりのセルを飛ばしたとき(置換できない種類の列。数値・日付・表示を書き換えた列など)。既定 `この列は置換できないため飛ばしました`、英語 `Skipped: this column cannot be replaced`。 */
  findReplaceCellUnsupported: string;
  /** 今の当たりのセルを飛ばしたとき(選択の列で、候補に無い名前になる)。既定 `候補に無い名前になるため飛ばしました`、英語 `Skipped: the result is not one of the options`。 */
  findReplaceCellNotOption: string;
  /** 今の当たりのセルを飛ばしたとき(入力の検査で断られた。`{message}` = 検査のメッセージ)。既定 `入力の検査で断られたため飛ばしました({message})`、英語 `Skipped: {message}`。 */
  findReplaceCellInvalid: GridLocaleTextTemplate<{ message: string }>;
  /** 今の当たりのセルを飛ばしたとき(置き換えても値が変わらない)。既定 `置き換えても値が変わらないため飛ばしました`、英語 `Skipped: the value would not change`。 */
  findReplaceCellUnchanged: string;
  /** 「選んだ範囲だけ」を入れるのに範囲が無いとき。既定 `先に表で 2 つ以上のセルを選んでください`、英語 `Select two or more cells first`。 */
  findInSelectionNeedsRange: string;
  /** すべて置換の間に表が変わり続けて、置換をやめたとき。既定 `表が変わり続けたため置換をやめました(何も置換していません)`、英語 `Stopped: the table kept changing (nothing was replaced)`。 */
  findReplaceInterrupted: string;
  /** フィルのボタンのツールチップとメニューの名前。既定 `オートフィル オプション`、英語 `Auto Fill Options`。 */
  fillOptions: string;
  /** フィルのボタンの読み上げの名前(`{kind}` = `fillSeries` / `fillCopy`)。既定 `オートフィル オプション({kind})`、英語 `Auto Fill Options ({kind})`。 */
  fillOptionsCurrent: GridLocaleTextTemplate<{ kind: string }>;
  /** フィルのメニュー。既定 `連続データ`、英語 `Fill Series`。 */
  fillSeries: string;
  /** フィルのメニュー。既定 `セルのコピー`、英語 `Copy Cells`。 */
  fillCopy: string;
  // ── 検証・保存・集計 ──
  /** `validate` が false / 空の文字を返したときのメッセージ。既定 `入力値が不正です`、英語 `Invalid value`。 */
  invalidValue: string;
  /** number エディタの検査(数値でない)。既定 `数値で入力してください`、英語 `Enter a number`。 */
  enterNumber: string;
  /** number エディタの検査(`integer`)。既定 `整数で入力してください`、英語 `Enter a whole number`。 */
  enterInteger: string;
  /** number エディタの検査(`min` だけ)。既定 `{min} 以上で入力してください`、英語 `Enter {min} or more`。 */
  enterMin: GridLocaleTextTemplate<{ min: number }>;
  /** number エディタの検査(`max` だけ)。既定 `{max} 以下で入力してください`、英語 `Enter {max} or less`。 */
  enterMax: GridLocaleTextTemplate<{ max: number }>;
  /** number エディタの検査(`min` と `max`)。既定 `{min}〜{max} で入力してください`、英語 `Enter a number from {min} to {max}`。 */
  enterRange: GridLocaleTextTemplate<{ min: number; max: number }>;
  /** date エディタで文字から打ち始めた入力が日付として読めないとき。既定 `日付で入力してください(例: 2026/3/15)`、英語 `Enter a date (e.g. 2026-03-15)`。 */
  enterDate: string;
  /** time エディタの検査(`strict`)と、エディタに打った文字が時刻として読めないとき(1.11.0 から)。既定 `時刻で入力してください(例: 9:30)`、英語 `Enter a time (e.g. 9:30)`。 */
  enterTime: string;
  /** datetime エディタの検査(`strict`)と、エディタに打った文字が日時として読めないとき(1.11.0 から)。既定 `日時で入力してください(例: 2026/3/15 9:30)`、英語 `Enter a date and time (e.g. 2026-03-15 09:30)`。 */
  enterDateTime: string;
  /** serverSide の保存に失敗したセルの下に出るチップ(`showSaveStatus`)。既定 `保存に失敗しました。値を戻しました`、英語 `Couldn't save. The value was restored.`。 */
  saveFailedCell: string;
  /** serverSide の読み込みに失敗したときのバー。既定 `行の取得に失敗しました({count} ブロック)`、英語は数で変わる(関数)。 */
  loadFailed: GridLocaleTextTemplate<{ count: number }>;
  /** 同上の × の読み上げの名前。既定 `エラー通知を閉じる`、英語 `Dismiss the error`。 */
  dismissLoadError: string;
  /** serverSide の保存に失敗したときのバー。既定 `変更の保存に失敗しました({count} 行)。値を元に戻しました`、英語は数で変わる(関数)。 */
  saveFailed: GridLocaleTextTemplate<{ count: number }>;
  /** 同上の × の読み上げの名前。既定 `保存エラー通知を閉じる`、英語 `Dismiss the save error`。 */
  dismissSaveError: string;
  /** 上の固定行の行見出しの読み上げの名前(`pinnedTopRows`)。既定 `上に固定 {row}`、英語 `Pinned to top {row}`。 */
  pinnedTopRow: GridLocaleTextTemplate<{ row: number }>;
  /** 下の固定行の行見出しの読み上げの名前(`pinnedBottomRows`)。既定 `下に固定 {row}`、英語 `Pinned to bottom {row}`。 */
  pinnedBottomRow: GridLocaleTextTemplate<{ row: number }>;
  /** 列のグループ(`columnGroups`)の閉じた見出しの開くボタンの読み上げの名前。既定 `{group} を開く`、英語 `Expand {group}`。 */
  expandColumnGroup: GridLocaleTextTemplate<{ group: string }>;
  /** 同上の開いた見出しの閉じるボタン。既定 `{group} を閉じる`、英語 `Collapse {group}`。 */
  collapseColumnGroup: GridLocaleTextTemplate<{ group: string }>;
  /** 列のグループの見出しの掴み手(グループごと動かす)。既定 `ドラッグで {group} を移動`、英語 `Drag to move {group}`。 */
  dragColumnGroup: GridLocaleTextTemplate<{ group: string }>;
  /** ツリーデータ(`treeData`)の閉じた行の開閉の印の読み上げの名前とツールチップ。`{row}` は木の列の値。既定 `{row} を開く`、英語 `Expand {row}`。 */
  expandTreeRow: GridLocaleTextTemplate<{ row: string }>;
  /** 同上の開いた行の閉じる印。既定 `{row} を閉じる`、英語 `Collapse {row}`。 */
  collapseTreeRow: GridLocaleTextTemplate<{ row: string }>;
  /** 同上で、木の列の値が空か空白だけの行の `{row}`(`{row}` は行番号)。既定 `行 {row}`、英語 `Row {row}`。 */
  treeRowNumber: GridLocaleTextTemplate<{ row: number }>;
  /** 入力行(`newRow`)の空の行に出す文字(`newRow.placeholder` を渡せばそちら)。最初の編集できる列に出す。既定 `ここに入力して行を追加`、英語 `Type here to add a row`。 */
  newRowPlaceholder: string;
  /** 同上の行番号の読み上げの名前(印は ＊)。既定 `新しい行`、英語 `New row`。 */
  newRowHeader: string;
  /** 同上で、値を書いてまだ行になっていないとき(印は ✎)。既定 `新しい行(下書き)`、英語 `New row (draft)`。 */
  newRowDraftHeader: string;
  /** 検索できる選択エディタ(select の `search`)の一覧で、`loadOptions` の候補を取っている間。既定 `候補を取得中…`、英語 `Loading options…`。 */
  selectSearchLoading: string;
  /** 同上の取得に失敗したとき(「再試行」のボタンは `retry`)。既定 `候補の取得に失敗しました`、英語 `Couldn't load the options`。 */
  selectSearchFailed: string;
  /** 同上で、打った文字に当たる候補が無いとき。既定 `一致する候補がありません`、英語 `No matching options`。 */
  selectSearchNoMatch: string;
  /** 複数選択のエディタ(select の `multiple`。1.11.0 から)の一覧の下の操作の説明(空の文字なら出さない)。既定 `Space で選ぶ、Enter で確定、Esc で取り消し`、英語 `Space to select, Enter to save, Esc to cancel`。 */
  multiSelectHint: string;
  /** 同上の検索のある列(`search` / `loadOptions`)の操作の説明(空の文字なら出さない。打った文字があれば `Enter` で候補を足す)。既定 `打って Enter で足す、Enter で確定、Esc で取り消し`、英語 `Type and press Enter to add, Enter to save, Esc to cancel`。 */
  multiSelectSearchHint: string;
  /** 同上の一覧で、`loadOptions` の候補を取っている間。既定 `候補を取得中…`、英語 `Loading options…`。 */
  multiSelectLoading: string;
  /** 同上の取得に失敗したとき(「再試行」のボタンは `retry`)。既定 `候補の取得に失敗しました`、英語 `Couldn't load the options`。 */
  multiSelectFailed: string;
  /** 同上で、打った文字に当たる候補が無いとき。既定 `一致する候補がありません`、英語 `No matching options`。 */
  multiSelectNoMatch: string;
  /** 時刻・日時・カレンダーの日付のエディタ(1.11.0 から)のカレンダーの読み上げの名前(`{column}` = 列の名前)。既定 `{column} のカレンダー`、英語 `Calendar for {column}`。 */
  dateEditorCalendar: GridLocaleTextTemplate<{ column: string }>;
  /** 時刻のエディタの時刻の一覧(`picker: 'list'`)の読み上げの名前。既定 `{column} の時刻`、英語 `Times for {column}`。 */
  timeEditorList: GridLocaleTextTemplate<{ column: string }>;
  /** 日時のエディタのカレンダーの下の時刻の入力欄(`timeInput`)の名前。既定 `時刻`、英語 `Time`。 */
  dateTimeEditorTime: string;
  /** 右クリックメニュー(`enableContextMenu`)をセルで開いたときの読み上げの名前。既定 `セルのメニュー`、英語 `Cell menu`。 */
  contextMenuCell: string;
  /** 同上(行番号で開いたとき)。既定 `行のメニュー`、英語 `Row menu`。 */
  contextMenuRow: string;
  /** 右クリックの標準の項目(1.18.0 から)の「切り取り」。既定 `切り取り`、英語 `Cut`。 */
  contextMenuCut: string;
  /** 同上の「コピー」。既定 `コピー`、英語 `Copy`。 */
  contextMenuCopy: string;
  /** 同上の「貼り付け」。既定 `貼り付け`、英語 `Paste`。 */
  contextMenuPaste: string;
  /** 同上で、クリップボードを読めなかった(クリップボードが無い・ブラウザに断られた)ときに、対象を選んでからその近くに出す案内(`{key}` = `Ctrl+V` / `⌘V`)。既定 `クリップボードを読めませんでした。{key} で貼り付けてください`、英語 `Couldn't read the clipboard. Press {key} to paste.`。 */
  contextMenuPasteFailed: GridLocaleTextTemplate<{ key: string }>;
  /** 同上の「上に行を挿入」(1 行)。既定 `上に行を挿入`、英語 `Insert row above`。 */
  contextMenuInsertRowAbove: string;
  /** 同上(2 行以上)。既定 `上に {count} 行を挿入`、英語 `Insert {count} rows above`。 */
  contextMenuInsertRowsAbove: GridLocaleTextTemplate<{ count: number }>;
  /** 同上の「下に行を挿入」(1 行)。既定 `下に行を挿入`、英語 `Insert row below`。 */
  contextMenuInsertRowBelow: string;
  /** 同上(2 行以上)。既定 `下に {count} 行を挿入`、英語 `Insert {count} rows below`。 */
  contextMenuInsertRowsBelow: GridLocaleTextTemplate<{ count: number }>;
  /** 同上の「行を削除」(1 行)。既定 `行を削除`、英語 `Delete row`。 */
  contextMenuDeleteRow: string;
  /** 同上(2 行以上)。既定 `{count} 行を削除`、英語 `Delete {count} rows`。 */
  contextMenuDeleteRows: GridLocaleTextTemplate<{ count: number }>;
  /** 同上の「内容を消す」。既定 `内容を消す`、英語 `Clear contents`。 */
  contextMenuClearContents: string;
  /** 同上の「メモを追加」(メモが無いセル)。既定 `メモを追加`、英語 `Add note`。 */
  contextMenuAddNote: string;
  /** 同上の「メモを編集」。既定 `メモを編集`、英語 `Edit note`。 */
  contextMenuEditNote: string;
  /** 同上の「メモを削除」。既定 `メモを削除`、英語 `Delete note`。 */
  contextMenuDeleteNote: string;
  /** 同上の「メモを見る」(見るだけのメモ・書けない表)。既定 `メモを見る`、英語 `View note`。 */
  contextMenuViewNote: string;
  /** 同上の「この値で絞り込む」(`{value}` = セルの文字。20 文字で切る)。既定 `「{value}」で絞り込む`、英語 `Filter by "{value}"`。 */
  contextMenuFilterByValue: GridLocaleTextTemplate<{ value: string }>;
  /** 同上で、セルが空のとき。既定 `空白で絞り込む`、英語 `Filter by blank`。 */
  contextMenuFilterByBlank: string;
  /** 同上の「昇順で並び替え」。既定 `昇順で並び替え`、英語 `Sort ascending`。 */
  contextMenuSortAscending: string;
  /** 同上の「降順で並び替え」。既定 `降順で並び替え`、英語 `Sort descending`。 */
  contextMenuSortDescending: string;
  /** 画面で書けるメモ(1.18.0 から)の画面の見出し。既定 `メモ`、英語 `Note`。 */
  noteEditorTitle: string;
  /** 同上の画面の読み上げの名前(`{cell}` = セルの番地)。既定 `メモ({cell})`、英語 `Note ({cell})`。 */
  noteEditorLabel: GridLocaleTextTemplate<{ cell: string }>;
  /** 同上の入力欄の名前。既定 `メモの文`、英語 `Note text`。 */
  noteEditorInput: string;
  /** 同上の下の段の案内(`{key}` = `Ctrl+Enter` / `⌘+Enter`)。既定 `{key} で保存 · Esc でやめる`、英語 `{key} to save · Esc to cancel`。 */
  noteEditorHint: GridLocaleTextTemplate<{ key: string }>;
  /** 同上で、見るだけのメモのとき。既定 `Esc で閉じる`、英語 `Esc to close`。 */
  noteEditorReadOnlyHint: string;
  /** 同上の「保存」のボタン。既定 `保存`、英語 `Save`。 */
  noteEditorSave: string;
  /** 同上の「削除」のボタン。既定 `削除`、英語 `Delete`。 */
  noteEditorDelete: string;
  /** 同上の「閉じる」のボタン(見るだけのメモ)。既定 `閉じる`、英語 `Close`。 */
  noteEditorClose: string;
  /** 複数の範囲(`multiRangeSelection`。1.19.0 から)の下部バーで、4 つ目からの範囲の数(`{count}`)。既定 `ほか {count}`、英語 `+{count} more`。 */
  selectionMore: GridLocaleTextTemplate<{ count: number }>;
  /** 同上で、つなげない範囲をコピーしたときにセルの近くに出す案内。既定 `複数の範囲ではコピーできません`、英語 `Can't copy these ranges together`。 */
  copyMultipleRangesUnavailable: string;
  /** 同上で、切り取ったときの案内。既定 `複数の範囲では切り取りできません`、英語 `Can't cut multiple ranges`。 */
  cutMultipleRangesUnavailable: string;
  /** 同上で、1 つのセルでないものを貼り付けたときの案内。既定 `複数の範囲には 1 つのセルだけ貼り付けられます`、英語 `Only a single cell can be pasted into multiple ranges`。 */
  pasteMultipleRangesUnavailable: string;
  /** 変更の追跡(`trackChanges`)の下部バーの件数。既定 `未保存 {rows} 行・{cells} セル`、英語は数で変わる(関数)。 */
  unsavedChanges: GridLocaleTextTemplate<{ rows: number; cells: number }>;
  /** 同上の未保存のセルのツールチップと読み上げの説明。`{value}` は変更前の値の文字。既定 `未保存(変更前: {value})`、英語 `Unsaved (was {value})`。 */
  unsavedCell: GridLocaleTextTemplate<{ value: string }>;
  /** 同上で、変更前の値が空のときの `{value}`。既定 `(空)`、英語 `(empty)`。 */
  unsavedEmptyValue: string;
  /** 同上で、変更前の値がチェックボックスのオンのときの `{value}`。既定 `オン`、英語 `checked`。 */
  unsavedChecked: string;
  /** 同上(オフのとき)。既定 `オフ`、英語 `unchecked`。 */
  unsavedUnchecked: string;
  /** 同上の未保存のセルがある行の行番号の読み上げの説明。既定 `未保存の変更あり`、英語 `Has unsaved changes`。 */
  unsavedRow: string;
  /** 同上で、ツリーデータ(`treeData`)の閉じた親の中に未保存の行があるときの、その親の行番号の読み上げの説明。既定 `閉じた中に未保存の変更あり`、英語 `Has unsaved changes inside`。 */
  unsavedInClosedTreeRow: string;
  /** 同上の `trackChanges={{ rows: true }}` で、グリッドで足した行の数(下部バーの件数の一部)。既定 `追加 {rows} 行`、英語は数で変わる(関数)。1.10.0 から。 */
  unsavedAddedRows: GridLocaleTextTemplate<{ rows: number }>;
  /** 同上で、グリッドで消した行の数。既定 `削除 {rows} 行`、英語は数で変わる(関数)。1.10.0 から。 */
  unsavedRemovedRows: GridLocaleTextTemplate<{ rows: number }>;
  /** 同上で、未保存のセルが無く行の追加か削除だけがあるときの件数。`{changes}` は `unsavedAddedRows` / `unsavedRemovedRows` をつないだ文字。既定 `未保存 {changes}`、英語 `Unsaved: {changes}`。1.10.0 から。 */
  unsavedRowChanges: GridLocaleTextTemplate<{ changes: string }>;
  /** 同上の件数をつなぐ文字。既定 `・`、英語 `, `。1.10.0 から。 */
  unsavedSeparator: string;
  /** 同上で、グリッドで足した行の行番号の読み上げの説明。既定 `追加した行(未保存)`、英語 `Added row (unsaved)`。1.10.0 から。 */
  unsavedAddedRow: string;
  /** 同上の右クリックメニューの項目(`revertItems`)。既定 `このセルの変更を取り消す`、英語 `Revert this cell`。 */
  revertCellChanges: string;
  /** 同上。既定 `この行の変更を取り消す`、英語 `Revert this row`。 */
  revertRowChanges: string;
  /** 同上。既定 `選択範囲の変更を取り消す`、英語 `Revert the selection`。 */
  revertSelectionChanges: string;
  /** 差分の表示(`trackChanges` の `baseline`)の下部バーの件数(変更のセル)。既定 `変更 {cells} セル({rows} 行)`、英語は数で変わる(関数)。追加と削除の行の数は `unsavedAddedRows` / `unsavedRemovedRows`、間は `unsavedSeparator`。1.13.0 から。 */
  diffChanges: GridLocaleTextTemplate<{ rows: number; cells: number }>;
  /** 同上で、大きな表を比べている途中の下部バーの文字。既定 `比べています…`、英語 `Comparing…`。1.13.0 から。 */
  diffComparing: string;
  /** 同上の下部バーの前の変更へ動くボタンの名前(▲)。既定 `前の変更へ`、英語 `Previous change`。1.13.0 から。 */
  diffPrevChange: string;
  /** 同上の次の変更へ動くボタンの名前(▼)。既定 `次の変更へ`、英語 `Next change`。1.13.0 から。 */
  diffNextChange: string;
  /** 同上の変更のセルのツールチップと読み上げの説明。`{value}` は baseline の値の文字。既定 `変更(前: {value})`、英語 `Changed (was {value})`。1.13.0 から。 */
  diffChangedCell: GridLocaleTextTemplate<{ value: string }>;
  /** 同上の変更のセルがある行の行番号の読み上げの説明。既定 `変更あり`、英語 `Has changes`。1.13.0 から。 */
  diffChangedRow: string;
  /** 同上の追加の行(baseline に無い行)の行番号の読み上げの説明。既定 `追加した行`、英語 `Added row`。1.13.0 から。 */
  diffAddedRow: string;
  /** 同上の削除の行(`showRemoved`)の読み上げの説明。既定 `削除した行`、英語 `Removed row`。1.13.0 から。 */
  diffRemovedRow: string;
  /** 同上の ▲ ▼(`goToNextChange` / `goToPrevChange`)で変更のセルへ動いたときの読み上げ(`aria-live`)。`{row}` は行の最初のデータの列の文字、`{column}` は列の `title`、`{change}` は `diffChangedCell` の文字、`{position}` / `{total}` は何番目か / 回る所の数。既定 `{row} の {column}: {change}({position} / {total})`、英語 `{column} of {row}: {change} ({position} of {total})`。1.13.0 から。 */
  diffNavCell: GridLocaleTextTemplate<{ row: string; column: string; change: string; position: number; total: number }>;
  /** 同上で追加の行・削除の行へ動いたときの読み上げ。`{change}` は `diffAddedRow` / `diffRemovedRow`。既定 `{change}: {row}({position} / {total})`、英語 `{change}: {row} ({position} of {total})`。1.13.0 から。 */
  diffNavRow: GridLocaleTextTemplate<{ row: string; change: string; position: number; total: number }>;
  /** 同上の `changedOnly` で変更が 1 つも無いときの空の表の文字(`noMatchingRows` の代わり。比べている途中は `diffComparing`)。既定 `変更はありません`、英語 `No changes`。1.13.0 から。 */
  diffNoChanges: string;
  /** 合計行の左端の文字(`totalRow.label` を渡せばそちら)。既定 `合計`、英語 `Total`。 */
  totalRowLabel: string;
  /** 合計行 / グループ行の集計の種類。既定 `平均`、英語 `Avg`。 */
  totalAverage: string;
  /** 合計行 / グループ行の集計の種類。既定 `最小`、英語 `Min`。 */
  totalMin: string;
  /** 合計行 / グループ行の集計の種類。既定 `最大`、英語 `Max`。 */
  totalMax: string;
  /** 合計行 / グループ行の集計の種類。既定 `個数`、英語 `Count`。 */
  totalCount: string;
  /** エクスポートの小計の行(`includeGroupRows`)。既定 `{label} 小計`、英語 `{label} subtotal`。 */
  exportSubtotal: GridLocaleTextTemplate<{ label: string }>;
  /** 読み込み中(`loading`)の下部バーの件数の所の文字と読み上げ。既定 `読み込み中`、英語 `Loading…`。1.15.0 から。 */
  loadingRows: string;
  /** ページ送り(`pagination`)の読み上げの名前(`<nav aria-label>`)。既定 `ページ`、英語 `Pagination`。1.15.0 から。 */
  paginationLabel: string;
  /** ページ送りの今のページの行の範囲(ページを替えたときの読み上げにも使う)。既定 `{from}–{to} / {total} 行`、英語 `{from}–{to} of {total}`。1.15.0 から。 */
  pageRange: GridLocaleTextTemplate<{ from: number; to: number; total: number }>;
  /** 同上で行が 0 のとき。既定 `0 行`、英語 `0 rows`。1.15.0 から。 */
  pageRangeEmpty: string;
  /** ページ送りの ‹ のボタンの名前。既定 `前のページ`、英語 `Previous page`。1.15.0 から。 */
  previousPage: string;
  /** ページ送りの › のボタンの名前。既定 `次のページ`、英語 `Next page`。1.15.0 から。 */
  nextPage: string;
  /** ページ送りのページの番号のボタンの名前(`{page}` は 1 始まり)。既定 `ページ {page}`、英語 `Page {page}`。1.15.0 から。 */
  goToPage: GridLocaleTextTemplate<{ page: number }>;
  /** 狭い表で縮めたページ送りの「3 / 25」(`{page}` は 1 始まり)。既定 `{page} / {pageCount}`、英語 `{page} of {pageCount}`。1.15.0 から。 */
  pageOfPages: GridLocaleTextTemplate<{ page: number; pageCount: number }>;
  /** ページ送りの「表示件数」の選ぶ欄の名前。既定 `表示件数`、英語 `Rows per page`。1.15.0 から。 */
  pageSizeLabel: string;
};

export type SpreadsheetGridDerivedSummary = {
  rowSummaryText: string;
  columnSummaryText: string;
  filterSummaryText: string;
  sortSummaryText: string;
  activeCellLabel: string;
  selectionLabel: string;
  selectionStatsText: string;
  // 追加(段階 2 DU-18): 選択範囲の列数の文言(既定の下部バーの「3 列」)。
  selectedColumnsText: string;
  selectionStats: SpreadsheetGridSelectionStats;
  hasGlobalFilter: boolean;
  // 追加: グローバルフィルター入力値の短縮表示です。
  globalFilterPreview: string | null;
  activeColumnFilterCount: number;
  hasAnyFilter: boolean;
  hasSorting: boolean;
  sortedColumnLabel: string | null;
};

// 追加(F-async): グローバルテキストフィルタの適用状態です。大規模データ(しきい値超)では
//   入力に対しビューを時間分割で適用するため、適用中は 'filtering'(進捗 0..1)になります。
//   空/無効は 'idle'、確定は 'ready'。serverSide では基本 'idle' / 'ready' です
//   (取得中表示は行スケルトンが担当)。
//   ローディング表示はグリッドが本体に重ねる組み込み overlay で行うため、通常はこの値を扱う必要は
//   ありません。カスタム UI(入力の無効化や独自インジケータ等)を出したい場合に slotContext 経由で
//   参照できます。
export type GlobalFilterStatus = 'idle' | 'filtering' | 'ready';

// 追加(選択範囲の集計): 2 セル以上を選んでいるときの、選択範囲のセル値の集計です(slotContext.selectionAggregates)。
//   集計するのは選択範囲のうち表示中のデータ行 × データ列のセルだけです(フィルターで隠れた行・グループ行・ラベル行・
//   行ドラッグ / 展開トグル / 自動グループ列は数えません)。数値の判定はグループ集計と同じ(数値と数値の文字列)。
//   大きな選択は時間分割で計算し、その間は status='computing'(値は未確定)になります。
export type GridSelectionAggregates = {
  // 'computing' = 計算中(progress は 0..1、値は 0 / undefined)。'ready' = 確定。
  status: 'computing' | 'ready';
  progress: number;
  // 集計の対象にしたセル数(データ行 × データ列)。
  cellCount: number;
  // 空でないセルの数(Excel の「データの個数」)。空 = null / undefined / 空文字。
  count: number;
  // 数値として数えたセルの数。sum / average / min / max の分母。
  numericCount: number;
  // 数値のセルが 1 つも無いときは undefined。
  sum: number | undefined;
  average: number | undefined;
  min: number | undefined;
  max: number | undefined;
  // SSRM で未読み込みの行を飛ばしたとき true(読み込み済みの行だけの集計)。
  partial: boolean;
};

// 追加: topBar / bottomBar へ渡す公開コンテキストです。
export type SpreadsheetGridSlotContext<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  rows: T[];
  filteredRows: T[];
  columns: GridColumn<T, F>[];
  visibleColumns: GridColumn<T, F>[];
  globalFilterText: string;
  // 追加: bar summary 用に列フィルター値を公開します。
  // 変更(記述子化): 値型を unknown → ColumnFilterValue へ閉じました(state 側と一致)。
  columnFilterValues: Record<string, ColumnFilterValue>;
  // 追加: bar summary 用にソート状態を公開します。
  sortState: GridSortState;
  setGlobalFilterText: (value: string) => void;
  activeCell: CellCoord | null;
  selection: GridSelection;
  // 追加: 利用側が helper import なしで使える派生 summary です。
  derivedSummary: SpreadsheetGridDerivedSummary;
  // 追加(F-async): グローバルフィルタの適用状態と進捗です。大規模データで時間分割中のみ
  //   'filtering'(progress 0..1)になります。ローディング表示はグリッドが本体へ重ねる組み込み
  //   overlay で行うため、通常は不要です。カスタム UI を出したい場合の参照用に公開しています。
  globalFilterStatus: GlobalFilterStatus;
  globalFilterProgress: number;
  // 追加(選択範囲の集計): 2 セル以上を選んでいるときの集計。それ以外 / showSelectionAggregates=false は null。
  //   グリッドは常に入れます。任意(?)なのは、自前で context を組み立てて既定バーを使う利用側の型を壊さないため。
  selectionAggregates?: GridSelectionAggregates | null | undefined;
  // 追加(1.8.0 / 変更の追跡): 未保存の変更の件数(trackChanges が効いていなければ null)。任意(?)なのは上と同じ理由。
  unsavedChanges?: GridChangesSummary | null | undefined;
  // 追加(1.15.0 / ページ送り): ページ送りの今のページと操作(pagination が効いていなければ null)。renderBottomBar で
  //   差し替えた表は、グリッドがページ送りを描かないので、これで描きます。任意(?)なのは上と同じ理由。
  pagination?: GridPaginationContext | null | undefined;
  // 追加(1.15.0 / 読み込み中の表示): loading prop の値(既定バーは件数の所に「読み込み中」を出す)。任意(?)なのは上と同じ理由。
  loading?: boolean | undefined;
  // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が selection)。範囲が 1 つなら [selection]、無ければ []。
  //   任意(?)なのは上と同じ理由。
  selectionRanges?: readonly NonNullable<GridSelection>[] | undefined;
};

// ── 追加(1.15.0 / ページ送り): pagination の公開型 ──
/**
 * `pagination` prop のオプション(`true` は既定のまま)。
 */
export type GridPaginationOptions = {
  /** 1 ページの行の数。既定 50。後から変えると、表示件数をこの値へ戻す(今のページの先頭の行が入るページへ)。 */
  pageSize?: number | undefined;
  /** 「表示件数」で選べる数。既定 `[20, 50, 100]`。`false` で「表示件数」を出さない。 */
  pageSizeOptions?: readonly number[] | false | undefined;
  /** 本体の見える高さに収まる行の数をページの大きさにする(「表示件数」は出さない)。既定 false。 */
  autoPageSize?: boolean | undefined;
};

/**
 * 今のページ(`onPageChange` / `getPageInfo()` / `renderBottomBar` の ctx の `pagination`)。
 */
export type GridPageInfo = {
  /** 今のページ(0 始まり。画面の番号は 1 始まり)。 */
  page: number;
  /** ページの数(行が無いときも 1)。 */
  pageCount: number;
  /** 1 ページの行の数。 */
  pageSize: number;
  /** 区切る前の行の数(絞り込みの後の見た目の行。入力行は数えない)。 */
  rowCount: number;
  /** このページの先頭の行の通し番号(0 始まり。ビュー行 index と同じ空間)。 */
  firstRow: number;
};

/**
 * `renderBottomBar` の ctx の `pagination`(今のページと操作)。
 */
export type GridPaginationContext = GridPageInfo & {
  /** 「表示件数」で選べる数(`pageSizeOptions: false` と `autoPageSize` では空)。 */
  pageSizeOptions: readonly number[];
  /** ページを替える(0 始まり。範囲の外は端へ寄せる)。 */
  setPage: (page: number) => void;
  /** 1 ページの行の数を替える(今のページの先頭の行が入るページへ)。 */
  setPageSize: (pageSize: number) => void;
};

// ── 追加(バッチ②/コンテキストメニュー): セル/行の汎用コンテキストメニュー(完全カスタム)の公開型群 ──
//   完全カスタム設計: ライブラリは固定の既定項目を一切持ちません。右クリック時のみ getContextMenuItems が
//   呼ばれ、返した項目でメニューを描画します。項目が空([])または getContextMenuItems 未指定のときは
//   ブラウザ標準の右クリックメニューへフォールスルーします(空のパネルは表示しません)。
//   ヘッダー右クリックは列メニュー(enableColumnMenu)が担当し、本メニューはボディ(セル/行NO ガター)専用です。

// 右クリック対象の識別です。
//   'cell'      : ボディのデータセル(列あり)。
//   'rowHeader' : 行NO ガター(列なし = 行そのものが対象)。
//   rowIndex はビュー行 index、colIndex は論理列 index(視覚順 左→中央→右 = handle.selectCell と同一空間)。
export type GridContextMenuTarget<T, F extends GridFrameworkTypes = GridFrameworkTypes> =
  | {
      type: 'cell';
      rowIndex: number;
      colIndex: number;
      rowKey: GridRowKey;
      row: T;
      column: GridColumn<T, F>;
      value: unknown;
    }
  | {
      type: 'rowHeader';
      rowIndex: number;
      rowKey: GridRowKey;
      row: T;
    };

// getContextMenuItems / onContextMenuOpen に渡す右クリックコンテキストです。
//   - clientX/clientY : 右クリックのビューポート座標(メニュー配置に使用済み。consumer の判断材料にも)。
//   - selection       : 現在のセル範囲選択(チェックボックス行選択は handle.getRowSelection で別途取得)。
//   - activeCell      : 現在のアクティブセル。
//   - isTargetSelected: 対象(cell はそのセル / rowHeader はその行)が selection に含まれるか。
//     「選択範囲に対する操作」か「単一対象への操作」かを consumer が分岐するための簡便値です。
/**
 * `getContextMenuItems` / `onContextMenuOpen` へ渡る右クリックの文脈です。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「コンテキストメニュー」節と同じ内容です。
 */
export type GridContextMenuParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /**
   * 右クリック対象。`{ type:'cell', rowIndex, colIndex, rowKey, row, column, value }` か
   * `{ type:'rowHeader', rowIndex, rowKey, row }`(行NO ガター)。`rowIndex` はビュー行 index、
   * `colIndex` は画面の列の並び(視覚順 左→中央→右 = `handle.selectCell` と同一空間。
   * 行ドラッグのハンドル列・展開トグル列・自動グループ列も数える。列は `column` / `column.key`
   * で見分ける)。
   */
  target: GridContextMenuTarget<T, F>;
  /**
   * `clientX` / `clientY`: 右クリックのビューポート座標(メニュー配置に使用済み。
   * 分岐の判断材料にも)。
   */
  clientX: number;
  /**
   * `clientX` / `clientY`: 右クリックのビューポート座標(メニュー配置に使用済み。
   * 分岐の判断材料にも)。
   */
  clientY: number;
  /** 現在のセル範囲選択。チェックボックス行選択は `handle.getRowSelection()` で別途取得。 */
  selection: GridSelection;
  // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が selection)。グリッドはいつも入れます。任意(?)なのは revertItems と同じ理由。
  /**
   * すべての範囲(1.19.0 から。足した順で、最後が `selection`。`multiRangeSelection`
   * で範囲を足していなければ `[selection]`、選択が無ければ `[]`。グリッドはいつも入れる)。
   */
  selectionRanges?: NonNullable<GridSelection>[] | undefined;
  /** 現在のアクティブセル。 */
  activeCell: CellCoord | null;
  /**
   * 対象(cell はそのセル / rowHeader はその行)が `selection` に含まれるか(`multiRangeSelection`
   * で範囲を足していれば、どれかの範囲に含まれるか。1.19.0 から)。「選択範囲への操作」
   * か「単一対象への操作」かを分岐する簡便値。
   */
  isTargetSelected: boolean;
  // 追加(1.8.0 / 変更の追跡): 未保存のセル / 行 / 選択範囲で「変更を取り消す」の項目(trackChanges のときだけ。返す項目に足して
  //   使う)。グリッドはいつも入れます(無ければ空の配列)。任意(?)なのは、自前で params を組み立てる利用側(テスト等)の型を壊さないため。
  /**
   * 変更の追跡(`trackChanges`)の「このセルの変更を取り消す」「この行の変更を取り消す」
   * 「選択範囲の変更を取り消す」の項目(1.8.0 から)。対象に未保存のセルがあるときだけ入り、
   * 無いとき・`trackChanges` が効いていないとき・`readOnly` の間は `[]`(グリッドはいつも入れる)。
   * 行の項目は行に対象のほかにも未保存のセルがあるとき、
   * 選択範囲の項目は範囲に対象のほかにも未保存のセルがあるときだけ。項目の `id` は
   * `ssg-revert-cell` / `ssg-revert-row` / `ssg-revert-selection`。使うときは `getContextMenuItems`
   * が返す配列に入れる。
   */
  revertItems?: GridContextMenuItem<F>[] | undefined;
  // 追加(1.18.0 / 右クリックの標準の項目): この表とこの対象で使える標準の項目の名前(おすすめの並び・区切りつき)。グリッドはいつも
  //   入れます(標準の項目の機能が無い構成では空)。任意(?)なのは revertItems と同じ理由。
  /**
   * この表とこの対象で使える標準の項目の名前(1.18.0 から。おすすめの並びで、区切り `'separator'`
   * つき)。表として使えない項目(読み取り専用の表の切り取り・貼り付け、`createRow`
   * の無い表の行の挿入など)は入らず、対象によって使えない項目は押せない形で出る。
   * `getContextMenuItems`
   * が返す配列に広げて使う(`[...(params.defaultItems ?? []), 'separator', 自分の項目]`。型は
   * `revertItems` と同じく省略可なので `?? []` を付ける)。グリッドはいつも入れる(`/lite` で
   * `standardContextMenuFeature` が無い構成では `[]`)。
   */
  defaultItems?: GridContextMenuItemName[] | undefined;
};

// アクション項目です。クリックで onSelect 実行後にメニューを自動で閉じます。
//   - id     : React key 用(省略時は配列 index)。
//   - icon   : 左 14px アイコン枠に表示(省略時は空スペーサで他項目とラベル左端を揃えます)。
//   - danger : 危険操作(削除等)の赤系強調(Mantine の color="red" 相当)。既定 false。
//   - kind   : 省略可(既定 'action')。
export type GridContextMenuActionItem<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  kind?: 'action' | undefined;
  id?: string | undefined;
  label: F['node'];
  icon?: F['node'] | undefined;
  disabled?: boolean | undefined;
  danger?: boolean | undefined;
  // 追加(1.18.0): 項目の右に出すキーの表示(`Ctrl+C` など。表示だけで、そのキーで項目を押すことはしない)。
  /**
   * 項目の右に薄く出すキーの文字(`'Ctrl+C'` など。1.18.0 から)。表示だけで、そのキーで項目を押すことはしない。
   * 読み上げの名前には入れず、`'Ctrl+C'` / `'⌘C'` / `'Shift+F2'` / `'Delete'` のような書き方なら `aria-keyshortcuts` で渡す。
   */
  shortcut?: string | undefined;
  onSelect: () => void;
};

// セクション見出し(非インタラクティブ / Mantine の Menu.Label 相当)です。項目群のグルーピング表示に使います。
export type GridContextMenuLabelItem<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  kind: 'label';
  id?: string | undefined;
  label: F['node'];
};

// 区切り線です。
export type GridContextMenuSeparatorItem = {
  kind: 'separator';
  id?: string | undefined;
};

// 完全自由描画のエスケープハッチ項目(「レンダラ」)です。
//   render に渡る close() でメニューを閉じられます(項目内のボタン等から任意タイミングで)。
export type GridContextMenuCustomItem<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  kind: 'custom';
  id?: string | undefined;
  render: (ctx: { close: () => void }) => F['node'];
};

// コンテキストメニュー項目の判別共用体です(action=既定 / label=見出し / separator / custom)。
//   ライブラリは既定項目を一切持たず、この配列が空(または getContextMenuItems 未指定)なら
//   ブラウザ標準メニューへフォールスルーします。
export type GridContextMenuItem<F extends GridFrameworkTypes = GridFrameworkTypes> =
  | GridContextMenuActionItem<F>
  | GridContextMenuLabelItem<F>
  | GridContextMenuSeparatorItem
  | GridContextMenuCustomItem<F>;

// 追加(1.18.0 / 右クリックの標準の項目): 標準の項目の名前です。enableContextMenu="standard" で出す項目と、params.defaultItems /
//   getContextMenuItems が返す配列に入れる名前('separator' は区切り)。
/**
 * 右クリックメニューの標準の項目の名前(1.18.0 から)。`params.defaultItems` に入り、
 * `getContextMenuItems` が返す配列に項目の代わりに入れられる(`'separator'` は区切り)。
 */
export type GridContextMenuItemName =
  | 'cut'
  | 'copy'
  | 'paste'
  | 'insertRowAbove'
  | 'insertRowBelow'
  | 'deleteRows'
  | 'clearContents'
  | 'note'
  | 'filterByValue'
  | 'sortAscending'
  | 'sortDescending'
  | 'revertChanges'
  | 'separator';

// 追加(1.18.0 の点検 MN6-05): getContextMenuItems が返す配列の 1 つ(項目か標準の項目の名前)。
/** `getContextMenuItems` が返す配列の 1 つ(項目 `GridContextMenuItem` か標準の項目の名前 `GridContextMenuItemName`。1.18.0 から)。 */
export type GridContextMenuEntry<F extends GridFrameworkTypes = GridFrameworkTypes> = GridContextMenuItem<F> | GridContextMenuItemName;

// 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書いたセルのメモです(行のキー × 列のキー。利用側が持つ)。
/** 画面で書けるセルのメモ(1.18.0 から。`cellNotes` / `onCellNotesChange`)。 */
export type GridCellNote = {
  /** メモを付けた行のキー(`rowKeyGetter` の値)。 */
  rowKey: GridRowKey;
  /** メモを付けた列の `key`。 */
  columnKey: string;
  /** メモの文(改行を含めてよい)。 */
  text: string;
  /** `true` なら見るだけ(画面では直せない・消せない)。 */
  readOnly?: boolean | undefined;
};

// 変更(1.18.0 の点検 MN6-04): type で分かれる共用体にしました(`type === 'edit'` で note / previous が null でないと分かる)。
/** `onCellNotesChange` の 2 つ目の引数(1 つの変更。`type` で分かれる)。 */
export type GridCellNoteChange =
  | {
      /** 足した。 */
      type: 'add';
      rowKey: GridRowKey;
      columnKey: string;
      /** 足したメモ。 */
      note: GridCellNote;
      previous: null;
    }
  | {
      /** 直した。 */
      type: 'edit';
      rowKey: GridRowKey;
      columnKey: string;
      /** 直した後のメモ。 */
      note: GridCellNote;
      /** 直す前のメモ。 */
      previous: GridCellNote;
    }
  | {
      /** 消した。 */
      type: 'delete';
      rowKey: GridRowKey;
      columnKey: string;
      note: null;
      /** 消したメモ。 */
      previous: GridCellNote;
    };

// ── 追加(G-1): セル操作の通知(onCellClick / onCellDoubleClick / onActiveCellChange)の公開型群 ──
//   対象はデータ行 × 利用側の列のセルだけです(列ヘッダー / 行番号 / グループ行 / ラベル行 / 展開行 /
//   SSRM の未ロード行 / 合成列 = 展開トグル・行ドラッグハンドル・自動グループ列は対象外)。
//   監査 RD-4(canEditCell の rowIndex の基準が経路で違う)と同じ混乱を避けるため、行は index ではなく
//   行データ + rowKey を主に渡し、index は view / source の両方を明示した名前で添えます(CellStyleContext と同基準)。
//   event はブラウザ標準(DOM)の MouseEvent です(React の合成イベントではない = core はフレームワーク非依存)。
//   束ね型 F へ項目を足すと既存の束縛型を壊すため、DOM 標準型で受けます。
/**
 * セル操作の通知(`onCellClick` / `onCellDoubleClick` / `onActiveCellChange`)が指すデータセル。
 * `rowIndex` はビュー行 index(フィルター / ソート後の表示位置 = `handle.selectCell` と同じ空間)、
 * `sourceRowIndex` は元 `rows` の index(serverSide では view index と同値)、`colIndex` は論理列 index
 * (視覚順 左→中央→右)。`value` はセルの生値(`getValue` 指定列はその戻り値。`valueFormatter` 適用前)。
 */
export type GridCellRef<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  row: T;
  rowKey: GridRowKey;
  rowIndex: number;
  sourceRowIndex: number;
  column: GridColumn<T, F>;
  columnKey: string;
  colIndex: number;
  value: unknown;
};

/**
 * `onCellClick` の引数。`GridCellRef` に、発火元のブラウザ標準(DOM)の `MouseEvent` を足したもの
 * (修飾キー `ctrlKey` / `shiftKey` / `metaKey` / `altKey` などを見たいとき用)。
 */
export type GridCellEventParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> = GridCellRef<T, F> & {
  event: MouseEvent;
};

/**
 * `onCellDoubleClick` の引数。`preventDefault()` を呼ぶと既定の動作(編集可能セルなら編集開始)を
 * 行わない(`event.preventDefault()` ではなく本関数)。タッチのダブルタップでは `event` は離したときの
 * `PointerEvent`(`MouseEvent` の派生)。
 */
export type GridCellDoubleClickParams<T, F extends GridFrameworkTypes = GridFrameworkTypes> =
  GridCellEventParams<T, F> & {
    preventDefault: () => void;
  };

// 追加: 公開 props です。
// 追加(slot-props / StyleX 併用): className 系スロットが受ける値の形です。
//   - string: 従来どおりの class 文字列。
//   - { className?, style? }: StyleX の stylex.props(...) の戻り値と同形。StyleX の動的スタイル
//     (関数スタイル)は「class + style 側の CSS 変数」の組で出力されるため、この形で受けないと
//     欠落します。style は当該パーツのルート要素へインラインで付与され、グリッドが位置決めに使う
//     座標 / 寸法(left / top / width / height / transform 等)はグリッド側が後勝ちで上書きします
//     (レイアウトは壊せません)。インライン style は状態クラス(選択 / ホバー等の背景)にも勝つため、
//     状態で切り替えたい装飾は className 側で行ってください。
//   - tooltip / dragGhost は命令的 DOM(document.body 直下)のため、style の数値は単位なしのまま
//     設定されます(px が必要な値は '12px' のように文字列で渡してください)。
export type GridSlotProps<F extends GridFrameworkTypes = GridFrameworkTypes> = string | { className?: string | undefined; style?: F['style'] | undefined };

// 解決済みスロット(内部用。view へ渡す形。参照は親で署名 memo 済み)。
export type GridResolvedSlot<F extends GridFrameworkTypes = GridFrameworkTypes> = { className?: string | undefined; style?: F['style'] | undefined };
export type GridResolvedSlots<F extends GridFrameworkTypes = GridFrameworkTypes> = Partial<
  Record<keyof GridClassNames<F>, GridResolvedSlot<F>>
>;

// 追加(UI CSS移行): 各パーツへ追加 className を差し込むスロットです。利用側はここに任意のクラス
//   (例: 別プロジェクトの Tailwind ユーティリティ / StyleX の stylex.props())を渡して局所調整
//   できます。基底クラスは未レイヤー・特異度 (0,1,0)(THEME-1)のため、同特異度のクラスは
//   読み込み順で勝敗が決まります(確実に勝たせるには連結セレクタ、または style.layer.css)。
// 変更(slot-props): 各値は GridSlotProps(string | { className, style })。全スロット配線済み。
//   StyleX は子孫セレクタを書けない(要素自身のクラスでしか装飾できない)ため、ここに無い内部要素
//   (ポップオーバー内のボタン / 入力欄等)はデザイントークン(--ssg-*)で調整してください。
/**
 * パーツ別スロット(`classNames` prop)です。各値は class 文字列か `{ className, style }` です。
 *
 * 各スロットの付与先は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「パーツ別スロット」節と同じ内容です。
 */
export type GridClassNames<F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // グリッドのルート要素(.ssg-root。className / style prop と同じ要素)。
  /** 付与先: ルート要素 `.ssg-root`(`className` / `style` prop と同じ要素) */
  root?: GridSlotProps<F> | undefined;
  // 既定トップバー(.ssg-bar--top)。renderTopBar 指定時はカスタム側が markup を持つため対象外。
  /**
   * `toolbar` / `statusBar`: 付与先: 既定トップバー `.ssg-bar--top` / 既定ボトムバー
   * `.ssg-bar--bottom`(`renderTopBar` / `renderBottomBar` 指定時は対象外)
   */
  toolbar?: GridSlotProps<F> | undefined;
  // 既定ボトムバー(.ssg-bar--bottom)。renderBottomBar 指定時は対象外。
  /**
   * `toolbar` / `statusBar`: 付与先: 既定トップバー `.ssg-bar--top` / 既定ボトムバー
   * `.ssg-bar--bottom`(`renderTopBar` / `renderBottomBar` 指定時は対象外)
   */
  statusBar?: GridSlotProps<F> | undefined;
  // ヘッダー行(.ssg-header-row。3 ペイン分)。
  /**
   * `headerRow` / `headerCell`: 付与先: ヘッダー行 /
   * 列ヘッダーセル(コーナー・行ヘッダーセルは含まない)
   */
  headerRow?: GridSlotProps<F> | undefined;
  // 列ヘッダーセル(.ssg-header-cell。コーナー / 行ヘッダーセルは含まない)。
  /**
   * `headerRow` / `headerCell`: 付与先: ヘッダー行 /
   * 列ヘッダーセル(コーナー・行ヘッダーセルは含まない)
   */
  headerCell?: GridSlotProps<F> | undefined;
  // 本体行(.ssg-body-row。データ行 / スケルトン行 / グループ行)。
  /** `bodyRow` / `bodyCell`: 付与先: 本体行(データ / スケルトン / グループ行)/ データセル */
  bodyRow?: GridSlotProps<F> | undefined;
  // データセル(.ssg-body-cell。グループ行のセルにも付与)。
  /** `bodyRow` / `bodyCell`: 付与先: 本体行(データ / スケルトン / グループ行)/ データセル */
  bodyCell?: GridSlotProps<F> | undefined;
  // 行ヘッダー「#」セル(.ssg-row-header-cell)とコーナーセル(両方)。
  /**
   * `rowHeaderCell` / `cornerCell`: 付与先: 行ヘッダー「#」セルとコーナーセル(`rowHeaderCell`
   * は両方、`cornerCell` はコーナーのみ)
   */
  rowHeaderCell?: GridSlotProps<F> | undefined;
  // ヘッダーのアイコンボタン(.ssg-icon-btn。列メニュー ⋮ 等)。
  /** 付与先: ヘッダーのアイコンボタン `.ssg-icon-btn` */
  iconButton?: GridSlotProps<F> | undefined;
  // 左上コーナーセル(.ssg-corner-cell。rowHeaderCell に加えて付与)。
  /**
   * `rowHeaderCell` / `cornerCell`: 付与先: 行ヘッダー「#」セルとコーナーセル(`rowHeaderCell`
   * は両方、`cornerCell` はコーナーのみ)
   */
  cornerCell?: GridSlotProps<F> | undefined;
  // グループ行(.ssg-body-row[data-ssg-group-row]。bodyRow に加えて付与)。
  /**
   * `groupRow` / `groupCell`: 付与先: グループ行 / グループ行のセル(`bodyRow` / `bodyCell`
   * に加えて付与)
   */
  groupRow?: GridSlotProps<F> | undefined;
  // グループ行のセル(.ssg-group-cell。bodyCell に加えて付与)。
  /**
   * `groupRow` / `groupCell`: 付与先: グループ行 / グループ行のセル(`bodyRow` / `bodyCell`
   * に加えて付与)
   */
  groupCell?: GridSlotProps<F> | undefined;
  // 展開行の帯(.ssg-detail-band。3 ペイン分)。
  /**
   * `detailBand` / `detailCard`: 付与先: 展開行の帯 / カード(`detailRow.className` に加えて付与)
   */
  detailBand?: GridSlotProps<F> | undefined;
  // 展開行のカード(.ssg-detail-card。detailRow.className に加えて付与)。
  /**
   * `detailBand` / `detailCard`: 付与先: 展開行の帯 / カード(`detailRow.className` に加えて付与)
   */
  detailCard?: GridSlotProps<F> | undefined;
  // 追加(label-row ②): ラベル行(.ssg-body-row[data-ssg-label-row]。bodyRow に加えて付与)。
  /**
   * `labelRow` / `labelRowContent`: 付与先: ラベル行(見出し / 区切り行)の行要素
   * `.ssg-body-row[data-ssg-label-row]`(`bodyRow` / `labelRow.className` に加えて付与。
   * 縦固定の複製にも付く)/ 中身の器 `.ssg-label-row-content`
   */
  labelRow?: GridSlotProps<F> | undefined;
  // 追加(label-row ②): ラベル行の中身の器(.ssg-label-row-content。中央ペインの sticky 要素)。
  /**
   * `labelRow` / `labelRowContent`: 付与先: ラベル行(見出し / 区切り行)の行要素
   * `.ssg-body-row[data-ssg-label-row]`(`bodyRow` / `labelRow.className` に加えて付与。
   * 縦固定の複製にも付く)/ 中身の器 `.ssg-label-row-content`
   */
  labelRowContent?: GridSlotProps<F> | undefined;
  // 追加(合計行 3A): 合計行(.ssg-total-row。3 ペイン分)。
  /**
   * `totalRow` / `totalCell`: 付与先: 合計行の行要素 `.ssg-total-row`(3 ペイン分。
   * `totalRow.className` に加えて付与)/ 合計行のセル `.ssg-total-cell`(`bodyCell` に加えて付与)
   */
  totalRow?: GridSlotProps<F> | undefined;
  // 追加(合計行 3A): 合計行のセル(.ssg-total-cell)。
  /**
   * `totalRow` / `totalCell`: 付与先: 合計行の行要素 `.ssg-total-row`(3 ペイン分。
   * `totalRow.className` に加えて付与)/ 合計行のセル `.ssg-total-cell`(`bodyCell` に加えて付与)
   */
  totalCell?: GridSlotProps<F> | undefined;
  // ポータル系パネルのルート(列メニュー / フィルター / コンテキストメニュー / select エディタ候補 /
  //   ツールパネル。document.body 直下に描画されるため .ssg-root の子孫ではありません)。
  /**
   * 付与先: ポータル系パネルの root(列メニュー / フィルター / コンテキストメニュー / メモの画面 /
   * select エディタ候補 / ツールパネル。表の外 = `popupContainer`)
   */
  popover?: GridSlotProps<F> | undefined;
  // メニュー項目(.ssg-menu-item。列メニュー / コンテキストメニュー)。
  /** 付与先: メニュー項目 `.ssg-menu-item`(列メニュー / コンテキストメニュー) */
  menuItem?: GridSlotProps<F> | undefined;
  // カスタムツールチップ(.ssg-tooltip。body 直下のシングルトン。複数グリッド同居時は最後に
  //   マウント / 更新したグリッドの値が使われます)。
  /**
   * 付与先: カスタムツールチップ `.ssg-tooltip`(表の外のシングルトン。
   * 複数グリッド同居時は最後に更新したグリッドの値)
   */
  tooltip?: GridSlotProps<F> | undefined;
  // 列 / 行ドラッグのゴースト([data-grid-drag-ghost]。body 直下、ドラッグ開始時に生成)。
  /** 付与先: 列 / 行ドラッグのゴースト `[data-grid-drag-ghost]` */
  dragGhost?: GridSlotProps<F> | undefined;
  // 行選択 / checkbox 列のチェックボックス glyph(.ssg-row-checkbox)。
  /** 付与先: 行選択 / checkbox 列のチェックボックス glyph `.ssg-row-checkbox` */
  checkbox?: GridSlotProps<F> | undefined;
  // セルエディタの枠(.ssg-cell-editor)。
  /** 付与先: セルエディタの枠 `.ssg-cell-editor` */
  cellEditor?: GridSlotProps<F> | undefined;
  // 0 行時の空状態(.ssg-empty-state)。
  /** 付与先: 0 行時の空状態 `.ssg-empty-state` */
  emptyState?: GridSlotProps<F> | undefined;
  // フィルターチップバー(.ssg-filter-chip-bar)。
  /** 付与先: フィルターチップバー `.ssg-filter-chip-bar` */
  filterChipBar?: GridSlotProps<F> | undefined;
  // SSRM のエラーバー(.ssg-ssrm-error-bar。取得失敗 / 保存失敗)。
  /** 付与先: SSRM のエラーバー `.ssg-ssrm-error-bar` */
  errorBar?: GridSlotProps<F> | undefined;
  // スクロール位置インジケーター(.ssg-scroll-hint)。
  /** 付与先: スクロール位置インジケーター `.ssg-scroll-hint` */
  scrollHint?: GridSlotProps<F> | undefined;
  // アクティブセル枠(.ssg-active-cell-overlay)。
  /** `activeCellOverlay` / `selectionOverlay`: 付与先: アクティブセル枠 / 範囲選択の塗り */
  activeCellOverlay?: GridSlotProps<F> | undefined;
  // 範囲選択の塗り(.ssg-selection-overlay)。
  /** `activeCellOverlay` / `selectionOverlay`: 付与先: アクティブセル枠 / 範囲選択の塗り */
  selectionOverlay?: GridSlotProps<F> | undefined;
  // 追加(motion-4 / M-3): コピー範囲の動く点線(.ssg-copy-range-overlay)。
  /** 付与先: コピー範囲の動く点線 `.ssg-copy-range-overlay` */
  copyRangeOverlay?: GridSlotProps<F> | undefined;
  // 追加(F-2): セル内検索バー(.ssg-find-bar)。
  /** 付与先: セル内検索バー `.ssg-find-bar` */
  findBar?: GridSlotProps<F> | undefined;
};

// 追加(imperative API #1): ref ハンドルのスクロール整列指定です。
//   'auto'  : 既に可視ならスクロールしない。はみ出す側の端へ最小スクロール。
//   'start' : 対象を可視帯の先頭(ヘッダー直下 / 左固定直右)へ。
//   'center': 対象を可視帯の中央へ。
//   'end'   : 対象を可視帯の末尾(下端 / 右端)へ。
export type ScrollAlign = 'auto' | 'start' | 'center' | 'end';

// 追加(proposals ⑧): スクロール位置(px)です。値はスクロールコンテナの生の
//   scrollTop / scrollLeft(getScrollPosition / setScrollPosition / onScroll で同一基準)。
export type GridScrollPosition = {
  top: number;
  left: number;
};

// 追加(proposals ⑧): onScroll 通知のパラメータです。source は変化の由来で、
//   'api' = setScrollPosition / scrollTo* 系(命令的 API)由来、'user' = それ以外
//   (ホイール / ドラッグ / キーボード等)。利用側は 2 グリッドの双方向スクロール同期で
//   'api' を無視することでループを止められます。
export type GridScrollEventParams = {
  top: number;
  left: number;
  source: 'user' | 'api';
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 G-08 の続き): 縦のスクロールが末尾にあるか(グリッドはいつも入れる。利用側が
  //   この型の値を自分で作るときに書かなくてよいよう省略可)。
  /**
   * 縦のスクロールが末尾(下端)にあるか(中身が見える高さより低いときも `true`)。ログのように行が増えるたびに末尾を
   * 見せる表で、末尾を追い続けるかの判定に使う(`source` では判定できない)。グリッドはいつも入れる。1.2.0 から。
   */
  atBottom?: boolean | undefined;
};

// 変更(export-scope 再編): エクスポートの対象範囲を「意味論ベース」の 4 値へ再編します。実利用で
//   「'visible' = フィルターで見えている行」という誤読が発生した(実体は仮想化ウィンドウ = 描画中の
//   行のため、出力行数がスクロール位置に依存して変わる)ことを受け、仮想化の内部事情が名前に漏れない
//   語彙に改めました。旧 'all' / 'visible' は 0.9.0 から非推奨の後方互換エイリアスで、1.0.0 で消しました。
/**
 * エクスポートの対象範囲です(exportCsv / downloadCsv / getExportData で共通)。
 * - `'view'`     : ビュー行全体(フィルター/ソート/列可視・固定順を反映)。**既定値**。スクロール位置に依存しません。
 * - `'raw'`      : 全ソース行(`rows` 配列順)。フィルターもソートも無視します(列は可視列・固定順に従います)。
 *                  serverSide はソース行配列を持たないため `'view'` 相当へフォールバックします(console.warn を出力)。
 * - `'rendered'` : 仮想化ウィンドウ(いま描画中の行のみ・オーバースキャン込み)。結果はスクロール位置に依存します。
 * - `'selection'`: 現在の選択範囲(セル/行/列)。選択なしのときは空(CSV は空文字 / データは空配列)を返します。
 * - `'page'`     : ページ送り(`pagination`)の今のページの行だけ(1.15.0 から)。ページ送りが無い表では `'view'` と同じ。
 *                  `'view'` はページ送りがあっても全ページです。
 */
// 変更(1.15.0 / ページ送り): 'page' を足しました(今のページだけ)。
export type CsvExportScope = 'view' | 'raw' | 'rendered' | 'selection' | 'page';

// 追加(imperative API #1): CSV エクスポートのオプションです。
export type CsvExportOptions = {
  // 出力範囲(既定 'view' = フィルター/ソート後のビュー行全体)。各値の意味は CsvExportScope の JSDoc 参照。
  scope?: CsvExportScope | undefined;
  // 先頭にヘッダー行(列タイトル)を付けるか(既定 true)。
  includeHeaders?: boolean | undefined;
  // 区切り文字(既定 ',')。'\t' を渡せば TSV になります。
  delimiter?: string | undefined;
  // 先頭に UTF-8 BOM を付けるか(exportCsv は既定 false / downloadCsv は既定 true)。
  bom?: boolean | undefined;
  // 追加(audit L-20): CSV インジェクション対策(既定 false)。= + - @ / タブ / CR で始まる値の先頭に ' を付け、
  //   表計算ソフトで数式として実行されないようにします(-5 など数値として読める値はそのまま。ヘッダー行は対象外)。
  escapeFormulas?: boolean | undefined;
  // 追加(label-row ④): ラベル行(labelRow)を出力に含めるか(既定 false)。true のとき、ラベル行は
  //   labelRow.exportText(未指定なら getLabel を先頭列・他列は空)の 1 行として出力されます。
  includeLabelRows?: boolean | undefined;
  // 追加(合計行 3A): 合計行(totalRow)を末尾に含めるか(既定 false)。scope 'view' のときだけ出力します。
  includeTotalRow?: boolean | undefined;
  // 追加(1.1.0 / 固定行): 固定行(pinnedTopRows / pinnedBottomRows)を含めるか(既定 false)。上の固定行は見出しの次、
  //   下の固定行は本体の行の後(合計行の前。pinnedBottomRowsPlacement: 'belowTotal' のときは合計行の後)。
  //   scope 'selection' では出しません。
  includePinnedRows?: boolean | undefined;
  // 追加(段階 2 DU-10): 行グルーピング中に、各グループの先頭へ小計の行を入れるか(既定 false)。scope 'view' のときだけ。
  //   グループ元の列は祖先の値と「<ラベル> 小計」、集計のある列(aggFunc)はそのグループの集計値、ほかの列は空です。
  includeGroupRows?: boolean | undefined;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の段を見出しの行の前に入れるか(既定 false)。
  //   includeHeaders が false のときは出しません。グループの名前は最初の列の位置に置き、ほかは空です。
  includeColumnGroups?: boolean | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の列(treeData.column)の値の前に深さぶんの字下げを入れるか(既定 false)。true は深さ 1 つに
  //   全角の空白 1 つ、文字列はその文字を深さの数だけ。
  treeIndent?: boolean | string | undefined;
};

// 追加(imperative API: getExportData): エクスポート用「整形済みデータ」のオプションです。CSV と同じ
//   scope セマンティクスを共有します(出力範囲のみ)。直列化に関わる delimiter / bom / includeHeaders は
//   持ちません(ヘッダーは columns として別途返すため、書き出すかは consumer 判断)。
export type GridExportOptions = {
  // 出力範囲(既定 'view')。CsvExportScope を共有します(各値の意味は型定義の JSDoc 参照)。
  scope?: CsvExportScope | undefined;
  // 追加(label-row ④): ラベル行を含めるか(既定 false)。true のとき rows にラベル行が混ざり、
  //   GridExportData.rowKinds で行種を判別できます。
  includeLabelRows?: boolean | undefined;
  // 追加(合計行 3A): 合計行(totalRow)を末尾に含めるか(既定 false)。scope 'view' のときだけ出力し、
  //   GridExportData.rowKinds の 'total' で判別できます。
  includeTotalRow?: boolean | undefined;
  // 追加(1.1.0 / 固定行): 固定行(pinnedTopRows / pinnedBottomRows)を含めるか(既定 false)。上の固定行は先頭(見出しの次)、
  //   下の固定行は本体の行の後(合計行の前。pinnedBottomRowsPlacement: 'belowTotal' のときは合計行の後)。scope 'selection' では
  //   出しません。GridExportData.rowKinds の 'pinned' で判別できます。
  includePinnedRows?: boolean | undefined;
  // 追加(段階 2 DU-10): 行グルーピング中に、各グループの先頭へ小計の行を入れるか(既定 false。CsvExportOptions と同じ)。
  //   GridExportData.rowKinds の 'group' で判別できます。
  includeGroupRows?: boolean | undefined;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の段を GridExportData.columnGroups に入れるか(既定 false)。
  includeColumnGroups?: boolean | undefined;
  // 追加(1.14.0 / エージェントの道具): 出すデータの行を絞る(scope が出すデータの行のうち start 番目(0 始まり)から count 行)。
  //   指定したときはデータの行だけを出す(ラベル行・グループの小計の行・合計行・固定行は数えず、出さない)。大きな表から一部の
  //   行だけを読むときに使います。
  rows?: { start: number; count: number } | undefined;
  // 追加(1.14.0): GridExportData.rowKeys に各行の行キーを入れるか(既定 false)。
  includeRowKeys?: boolean | undefined;
  // 追加(1.16.0 / セルの結合): GridExportData.cellSpans に結合(spanRows / colSpan)を入れるか(既定 false)。
  includeCellSpans?: boolean | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): GridExportData.notes にセルのメモ(列の cellNote と書いたメモ)を入れるか(既定 false)。
  includeNotes?: boolean | undefined;
  // 追加(1.19.0 / 複数の範囲): scope 'selection' で 1 つの範囲だけを出す(getSelectionRanges() の番号。0 = 最初に足した範囲)。
  //   無い番号なら何も出しません。省くと、範囲が 2 つ以上ならコピーと同じ規則でつなぎます(つなげなければ最後の範囲)。
  rangeIndex?: number | undefined;
};

// 追加(imperative API: getExportData): エクスポート 1 セルの内容です。
//   - value: 生のセル値(getCellValue)。Excel の型付きセル / 数値書式に使えます。
//   - text : 文字列表現。CSV / クリップボードと同じ規則(formatClipboardValue ?? String(value ?? ''))。
export type GridExportCell = {
  value: unknown;
  text: string;
};

// 追加(imperative API: getExportData): 列メタ + 2 次元セルの、シリアライズ非依存なエクスポートモデルです。
//   ライブラリは xlsx を同梱せず、この「整形済みデータ」を提供します(導線)。consumer は exceljs /
//   hucre / SheetJS など任意のライブラリへ流し込みます(xlsx / ods / json など出力形式も自由)。
//   - columns: 列メタ(視覚順 / scope='selection' では選択列のみ)。key はオブジェクト系ライブラリ
//     (hucre の data / writeObjects、SheetJS の json_to_sheet 等)向け、title はヘッダー表示向けです。
//   - rows   : scope の行レンジぶんのセル 2 次元配列(SSRM 未ロード行はスキップ)。各行のセル順は
//     columns と同順です。
export type GridExportData = {
  columns: { key: string; title: string }[];
  rows: GridExportCell[][];
  // 追加(label-row ④): rows と同じ長さの行種配列です(includeLabelRows / includeTotalRow で行が増えるときのみ存在)。
  //   'label' の行は labelRow.exportText 由来のセル列で、Excel 側で結合セル / 書式を当てる判定に使えます。
  //   追加(合計行 3A): 'total' は末尾の合計行です。
  //   追加(段階 2 DU-10): 'group' はグループの小計の行です(includeGroupRows のとき)。
  //   追加(1.1.0 / 固定行): 'pinned' は固定行です(includePinnedRows のとき)。
  rowKinds?: Array<'data' | 'label' | 'total' | 'group' | 'pinned'> | undefined;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの段(上の段から順。includeColumnGroups で columnGroups があるときだけ)。
  //   各段は columns の中の位置(start)と列数(span)のグループで、グループの無い所は入りません(Excel の結合セルの範囲)。
  columnGroups?: GridExportColumnGroup[][] | undefined;
  // 追加(1.9.0 / ツリーデータ): rows と同じ長さの、木の深さ(一番上 = 0)。ツリーデータのときだけ。データの行でない行(ラベル行・
  //   合計行・固定行)は null。
  treeLevels?: (number | null)[] | undefined;
  // 追加(1.14.0): rows と同じ長さの行キー(includeRowKeys のときだけ)。データの行でない行(ラベル行・小計の行・合計行・固定行)は null。
  rowKeys?: (GridRowKey | null)[] | undefined;
  // 追加(1.14.0 / エージェントの道具の実アプリの点検 AT2-02): serverSide で読み込んでいないために出さなかった行の数(1 つ以上の
  //   ときだけ)。rows を指定したときは、範囲の中で最初の読み込んでいない行で止める(start と count は表示の位置で数える)。
  unloadedRows?: number | undefined;
  // 追加(1.16.0 / セルの結合): 結合(includeCellSpans のときだけ)。位置は rows と columns の中(Excel の mergeCells の範囲)。
  //   1 セルだけのもの・データの行でない行は入りません。値は結合のすべての行に入っています(rows はいつも行ごとの値)。
  cellSpans?: GridExportCellSpan[] | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): セルのメモ(includeNotes のときだけ)。位置は rows と columns の中。text は列の cellNote と
  //   書いたメモを改行でつないだもの(セルのツールチップと同じ)。データの行でない行は入りません。
  notes?: GridExportNote[] | undefined;
};

// 追加(state v2): 列メタのシリアライズ単位です(getState / applyState の GridState.columns 要素)。
//   grid UI が変更しうる列メタ(可視 / 順序 / ピン)だけを持ちます。
//   - key     : 対象列の識別子(GridColumn.key)。applyState はこの key で現 columns へマージします。
//   - visible : 列の表示 / 非表示(Column Chooser)。未指定=表示(既定)。
//   - pinned  : 列固定(列メニュー / ヘッダー D&D)。未指定=非固定(center)。
//   順序は「配列順」で表現します(GridState.columns の並び = 列順)。
//   flex / width は意図的に持ちません:
//   - flex は grid UI が変更しないため(consumer 宣言値が常に正)、保存すると古い値が再読込で
//     上書きしてしまう(stale-override)だけで利得がありません。
//   - width(手動リサイズ幅)は GridState.columnWidths で既にカバー済みです(二重表現の回避)。
export type GridColumnState = {
  key: string;
  visible?: boolean | undefined;
  pinned?: GridColumnPinned | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 H-04): 行グルーピングの対象か(列の rowGroup)。includeGroupingInState のときだけ、
  //   rowGroup を書いた列に入ります。applyState / restoreColumnsFromState は入っている列だけ戻します。
  rowGroup?: boolean | undefined;
};

// 追加(state #1): 列状態のシリアライズ可能スナップショットです(getState / applyState の入出力)。
//   永続化(localStorage 等)は consumer に委ね、グリッドは get/apply + version だけを提供します。
//   対象は reducer 内の永続スライス(手動リサイズ幅 / フィルター / ソート)と、列メタ(v2: 可視 / 順序 /
//   ピン)です。activeCell / selection などの一時 UI は含めません。columnWidths は手動リサイズした列
//   のみを含みます(flex 列はエントリを持たない規約)。columns は列メタで、配列順 = 列順です。
//   version は形式変更時に applyState 側で旧バージョンを移行するための番号です。
//   - v1: columns フィールド無し。applyState では columns:undefined 扱いで列メタを触りません(後方互換)。
//   - v2: columns を含めます。column 順序 / visible / pinned を get/apply します。
export type GridState = {
  version: number;
  columnWidths: Record<string, number>;
  filters: GridFilterState;
  sort: GridSortState;
  // 追加(state v2): 列メタ(可視 / 順序 / ピン)。配列順 = 列順。undefined = 列メタ未適用(v1 後方互換)。
  //   applyState は onColumnsChange が指定されているときのみ反映します(getState は read-only で常に出力)。
  columns?: GridColumnState[] | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 H-04): 折りたたんでいるグループのキー(GridGroupRow.groupKey)。
  //   includeGroupingInState のときだけ入ります(列の rowGroup は columns の各列の rowGroup)。
  collapsedGroups?: string[] | undefined;
  // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループの key(GridColumnGroup.key)。開閉できるグループ
  //   (collapsible)があるときだけ入ります。
  closedColumnGroups?: string[] | undefined;
  // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー。ツリーデータのときだけ入ります(絞り込みの間の開閉は入らない)。
  closedTreeRows?: GridRowKey[] | undefined;
  // 追加(1.15.0 / ページ送り): 今のページ(0 始まり)と 1 ページの行の数。pagination が効いているときだけ入ります。
  page?: number | undefined;
  pageSize?: number | undefined;
};

// 追加(dogfood DU-06): applyState に渡せる形です。渡したスライスだけを変え、渡さない(undefined の)スライスは今のまま
//   残します(`{ sort }` だけ渡すと列幅とフィルターが既定へ戻っていた)。filters も globalText / columnFilters の片方だけを
//   渡せます。getState() の値(GridState)はそのまま渡せます(全部のスライスがあるので全部置き換わる)。
/**
 * `applyState` に渡す状態。`getState()` の値をそのまま渡せる。渡したスライスだけを変え、省略した(`undefined` の)
 * スライスは今のまま残す(`filters` も `globalText` / `columnFilters` の片方だけ渡せる)。
 */
export type GridStatePatch = {
  version?: number | undefined;
  columnWidths?: Record<string, number> | undefined;
  filters?: Partial<GridFilterState> | undefined;
  sort?: GridSortState | undefined;
  columns?: GridColumnState[] | undefined;
  collapsedGroups?: string[] | undefined;
  closedColumnGroups?: string[] | undefined;
  closedTreeRows?: GridRowKey[] | undefined;
  // 追加(1.15.0 / ページ送り)
  page?: number | undefined;
  pageSize?: number | undefined;
};

// 追加(imperative API #1): ref ハンドル(SpreadsheetGridProps.ref で受け取る命令的 API)です。
//   設計方針: 状態(列幅/可視/sort/filter 等)は controlled のまま。ここには「prop で表現できない
//   一発操作」だけを載せます(スクロール / 選択操作 / CSV / 状態の保存・復元)。
//   - viewRowIndex / colIndex は「ビュー座標」です(フィルター/ソート適用後の表示上の index。
//     colIndex は視覚順 = 固定列を含む左→中央→右の並び)。範囲外の index は内部でクランプ/無視します。
/**
 * 命令的 API です(`ref` prop で受け取るハンドル)。状態は props で controlled のまま、props で表現しづらい
 * 一発操作(スクロール / 選択 / エクスポート / 状態の保存・復元など)だけを提供します。
 * `viewRowIndex` / `colIndex` はビュー座標(フィルター / ソート適用後の表示 index。`colIndex` は固定列を含む
 * 左→中央→右の視覚順)です。
 *
 * 各メソッドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「命令的 API」節の表と同じ内容です。
 */
export type SpreadsheetGridHandle<T> = {
  // ── viewport(スクロール)──
  // 指定行が可視になるようスクロールします(align 既定 'auto')。
  /**
   * 指定行を可視域へ。`align`(既定 `'auto'`): `'auto'`(最小スクロール。
   * 見える高さより背の高い行は上端に合わせる) / `'start'` / `'center'` / `'end'`。`labelRow.sticky`
   * の表では、`'start'` と上へ動かす `'auto'` は行を固定した見出しの下に置く。
   */
  scrollToRow: (viewRowIndex: number, options?: { align?: ScrollAlign | undefined }) => void;
  // 指定セルが可視になるよう縦横スクロールします(固定列は横スクロール対象外)。
  /**
   * 指定セルを縦横とも可視域へ。固定列(左右ピン)は常に可視のため横スクロールしない。`'auto'` では、
   * 見える幅より広い列は左端に合わせる。
   */
  scrollToCell: (
    viewRowIndex: number,
    colIndex: number,
    options?: { align?: ScrollAlign | undefined },
  ) => void;
  // 先頭 / 末尾へスクロールします。
  /**
   * `scrollToTop()` / `scrollToBottom()`: 先頭 / 末尾へ。行高を実測するモード(auto-height 列 /
   * 展開行)でも、`scrollToBottom()` は直後の計測で総高が伸びた分を短時間(約 1
   * 秒・上スクロールで中断)自動で再補正し、1 回の呼び出しで末尾に届く。
   */
  scrollToTop: () => void;
  /**
   * `scrollToTop()` / `scrollToBottom()`: 先頭 / 末尾へ。行高を実測するモード(auto-height 列 /
   * 展開行)でも、`scrollToBottom()` は直後の計測で総高が伸びた分を短時間(約 1
   * 秒・上スクロールで中断)自動で再補正し、1 回の呼び出しで末尾に届く。
   */
  scrollToBottom: () => void;
  // 現在描画中の行ウィンドウ [startIndex, endIndex)(end 排他)。空のときは null。
  /** 現在描画中の行ウィンドウ `{ startIndex, endIndex }`(end 排他)。空は `null`。 */
  getVisibleRowRange: () => { startIndex: number; endIndex: number } | null;
  // 追加(proposals ⑧): スクロール位置(px)の取得です。値はスクロールコンテナの生の
  //   scrollTop / scrollLeft で、setScrollPosition / onScroll と同一基準(往復で一貫)。
  //   コンテナ未マウント時は null を返します。
  /**
   * 現在のスクロール位置 `{ top, left }`(px)。値はスクロールコンテナの生の `scrollTop` /
   * `scrollLeft` で、`setScrollPosition` / `onScroll` と同一基準(往復で一貫)。未マウント時は
   * `null`。
   */
  getScrollPosition: () => GridScrollPosition | null;
  // 追加(1.2.0 / G-08 の続き): 縦のスクロールが末尾にあるか(未マウントは false)。
  /**
   * 縦のスクロールが末尾(下端)にあるか(`boolean`。中身が見える高さより低いときも `true`、2px
   * 以下の差は末尾(拡大縮小の小数や、Firefox が 100 万行の表の高さを丸める分)。未マウント時は
   * `false`)。ログのように行が増えるたびに末尾を見せる表で、
   * 行を足す前に呼んで末尾を追うかを決める。`onScroll` の `atBottom` も同じ判定。1.2.0 から。
   */
  isAtBottom: () => boolean;
  // 追加(proposals ⑧): スクロール位置(px)の設定です。top / left は省略側を現状維持し、
  //   スクロール可能範囲へクランプします。既定 behavior は 'auto'(即時)。
  //   2 グリッドの双方向同期では 'auto' を推奨します('smooth' は途中フレームの onScroll が
  //   source:'user' になり得るため)。
  /**
   * スクロール位置の設定(px)。省略側は現状維持・スクロール可能範囲へクランプ。`behavior` は
   * `'auto'`(既定・即時)/ `'smooth'`。2 グリッドの双方向同期では `'auto'` を推奨(`'smooth'`
   * は途中フレームの `onScroll` が `source:'user'` になり得る)。
   */
  setScrollPosition: (
    position: { top?: number | undefined; left?: number | undefined },
    options?: { behavior?: 'auto' | 'smooth' | undefined },
  ) => void;

  // ── 選択 / アクティブセル ──
  // 現在のアクティブセル座標(なければ null)。
  /**
   * 現在のアクティブセル `{ row, col }`(なければ `null`)。`selectCell` / `setActiveCell` /
   * `applyState` の直後に同じ処理の中で読んでも、
   * 変えた後の値を返す(選択・行選択・展開行の読み取りも同じ)。
   */
  getActiveCell: () => CellCoord | null;
  // アクティブセルを設定(null で解除)。scrollIntoView:true で可視化も行います。
  /**
   * アクティブセル設定(`null` で解除)。`scrollIntoView: true`
   * で可視化も行う(固定列のセルでも縦方向へスクロールする)。中央ペイン(固定でない列)のセルは、
   * 指定が無くてもアクティブセルの位置が変わると見える位置までスクロールされる(クリック /
   * キー操作と同じ動き)。ラベル行(`labelRow`)を指したときは、下のデータ行(無ければ上)へ寄せる。
   * フォーカスは移さない(続けてキー操作や入力を受けたいときは `focus()` も呼ぶ)。
   */
  setActiveCell: (
    cell: CellCoord | null,
    options?: { scrollIntoView?: boolean | undefined },
  ) => void;
  // 現在の選択状態。
  /**
   * 現在の選択状態(`GridSelection`)。範囲を足した表(`multiRangeSelection`)
   * では最後の範囲(アクティブセルのある範囲)。
   */
  getSelection: () => GridSelection;
  // 単一セルを選択(クリック相当)。scrollIntoView:true で可視化も行います。
  /**
   * 単一セル選択(クリック相当)。スクロールの扱いと、ラベル行を指したときの扱いは `setActiveCell`
   * と同じ。クリックと違ってフォーカスは移さない(続けてキー操作や入力を受けたいときは `focus()`
   * も呼ぶ)。
   */
  selectCell: (
    viewRowIndex: number,
    colIndex: number,
    options?: { scrollIntoView?: boolean | undefined },
  ) => void;
  // セル範囲を選択(ドラッグ選択相当)。アンカーは range.start です。
  /**
   * セル範囲選択(ドラッグ相当)。アンカーは `range.start`。`range.start` がラベル行のときは、
   * 範囲はそのままで、アクティブセルだけを範囲の向き(無ければ逆)のデータ行へ寄せる。
   * 範囲がラベル行だけのときは、寄せたデータ行の同じ列の範囲にする。
   */
  selectRange: (range: CellRange, options?: { scrollIntoView?: boolean | undefined }) => void;
  // 選択を解除します。
  /** 選択解除。 */
  clearSelection: () => void;
  // 選択に交差する行(distinct)を返します。SSRM はロード済み行のみ。
  /**
   * 選択に交差する行(distinct)を返す。範囲を足した表(`multiRangeSelection`)
   * ではすべての範囲に交差する行(重なりは 1 回、表の並び順)。serverSide はロード済み行のみ。
   */
  getSelectedRows: () => T[];
  // 追加(1.19.0 / 複数の範囲): すべての範囲を読む / まとめて選ぶ。
  /**
   * すべての範囲(`NonNullable<GridSelection>[]`。1.19.0 から)。足した順で、最後が
   * `getSelection()`(アクティブセルのある範囲)。選択が無ければ `[]`。行の番号は `getSelection()`
   * と同じ(ページ送りがあっても通し番号)。
   */
  getSelectionRanges: () => NonNullable<GridSelection>[];
  /**
   * 範囲をまとめて選ぶ(1.19.0 から。`getSelectionRanges()` の戻りをそのまま渡せる)。
   * 最後の範囲の始まりにアクティブセルを置く(ラベル行なら `selectRange` と同じく寄せる)。
   * はみ出しは詰め、重なりはそのまま持つ。`[]` は選択を外す(アクティブセルは残す)。
   * `multiRangeSelection` が効いていない表では最後の範囲だけを選ぶ(開発時に 1 回警告)。
   * ページ送りの表は最後の範囲のページへ替え、そのページに入らない範囲は外す(開発時に警告)。範囲は
   * 100 まで(古い方から外す)。
   */
  selectRanges: (
    ranges: readonly NonNullable<GridSelection>[],
    options?: { scrollIntoView?: boolean | undefined },
  ) => void;
  // 追加(dogfood DU-03): 行キー / 列キーから今の位置を引きます(ソート中に足した行を選ぶとき、rows.findIndex は
  //   表示位置ではないため別の行を選んでいた)。
  /**
   * 行キー(`rowKeyGetter` の値)から今の表示位置(`viewRowIndex`)を返す。
   * 表示に無い行(フィルターで外れた / 閉じたグループの中 / serverSide で未ロード)は `-1`。
   * 表示されているラベル行(`labelRow`)のキーと、差分の表示の削除の行(`showRemoved`。1.13.0 から)
   * のキーも引ける(グループ行は対象外。どちらもセルを持たないので、その位置へ `selectCell`
   * すると次のデータの行を選ぶ)。並び替えや絞り込みの中で行を足して選ぶときは、`rows.findIndex`
   * の代わりにこれを使う(`rows` の位置は表示位置と違う)。
   */
  getViewRowIndex: (rowKey: GridRowKey) => number;
  /**
   * 列キーから今の `colIndex`(固定列と、行ドラッグのハンドル列などライブラリが足す列を含む視覚順)
   * を返す。表示していない列(`visible: false` / グループ化中のグループ元列)は `-1`。
   */
  getColIndex: (columnKey: string) => number;
  // 追加(段階 2 N-4): 行番号の列と同じ番号(ラベル行を数えない)。利用側でラベル行を数え直していた。
  /**
   * 行キーから、行番号の列に出ている番号(1 始まり)を返す。ラベル行(`labelRow`)は数えないので、
   * ラベル行があると `getViewRowIndex(rowKey) + 1` とは違う。ラベル行のキーと表示に無い行は
   * `null`。「3 行目に誤りがあります」のように、
   * 利用者が画面で見る行番号でメッセージを出すときに使う。
   */
  getRowNumber: (rowKey: GridRowKey) => number | null;
  // 追加(1.14.0 / エージェントの道具): getViewRowIndex の逆(表示位置 → 行キー)。アクティブセルや選択の行を行キーで知るのに使う。
  /**
   * 表示位置(`viewRowIndex`)から行キーを返す(`getViewRowIndex` の逆。1.14.0 から)。
   * アクティブセル(`getActiveCell()`)や選択の行を行キーで知るのに使う。ラベル行は `rowKeyGetter`
   * の値。範囲外・整数でない位置・グループ行・入力行(`newRow`)・serverSide
   * でまだ読み込んでいない行は `null`。
   */
  getRowKey: (viewRowIndex: number) => GridRowKey | null;
  // 追加(1.14.0): 下部バーの「行 3 / 12」と同じ数(絞り込みの後の行の数 / すべての行の数)。
  /**
   * 下部バーの「行 3 / 12」と同じ数 `{ shown, total, loading }`(`GridRowCounts`。1.14.0 から)。
   * `shown`
   * は絞り込みの後のデータの行の数(行グルーピングで閉じたグループの中の行・ツリーデータで閉じた親の下の当たった行も数える)、
   * `total` はすべてのデータの行の数(ラベル行は数えない)。serverSide はどちらもサーバーの件数。
   * `loading` は serverSide でサーバーから読んでいる間
   * `true`(条件を変えてから取り直しを始めるまでの待ち・見えている範囲の取得・保存を待つ間。
   * 行がそろっていれば `false`。clientSide はいつも `false`)。
   */
  getRowCounts: () => GridRowCounts;
  // 追加(1.15.0 / ページ送り): ページを替える(0 始まり。範囲の外は端へ寄せる)/ 1 ページの行の数を替える / 今のページ。
  //   pagination が効いていなければ何もしない(getPageInfo は null)。
  /**
   * ページを替える(0 始まり。範囲の外は端へ寄せる)。編集中ならその値を確定してから替え、
   * アクティブセルがあれば新しいページの先頭の行の同じ列に置く。
   */
  setPage: (page: number) => void;
  /**
   * 1 ページの行の数を替える(正の整数。小数は切り捨て)。今のページの先頭の行が入るページを見せる。
   * `pageSizeOptions` に無い数も使え、そのときは「表示件数」の選択肢に足して見せる。`autoPageSize`
   * の表では何もしない(数は表の高さで決まる)。
   */
  setPageSize: (pageSize: number) => void;
  /**
   * 今のページ `GridPageInfo` = `{ page, pageCount, pageSize, rowCount, firstRow }`(`page` は 0
   * 始まり、`rowCount` は区切る前の行の数 = 入力行は数えない、`firstRow`
   * はこのページの先頭の行の通し番号)。
   */
  getPageInfo: () => GridPageInfo | null;

  // ── フォーカス / 編集の開始 ──
  // 追加(dogfood DU-02): モーダルを閉じた後などにキーをグリッドへ戻す / 行を足してすぐ打てるように編集を始める。
  /**
   * グリッド(キー操作を受ける要素)へフォーカスを移す(`imeDirectInput` 有効時は入力受けへ)。
   * 右クリックメニューから開いたモーダルを閉じた後など、キーがグリッドへ届かなくなったときに呼ぶ。
   */
  focus: () => void;
  /**
   * そのセル(省略時はアクティブセル)の編集を始める(`F2` と同じ。今の値でエディタを開く)。
   * セルを単一選択にして見える位置へスクロールし、フォーカスもエディタへ移す。始めたら `true`。
   * 編集できないセル(`readOnly` / `editable: false` / `canEditCell` / checkbox 列 / グループ行 /
   * ラベル行)・範囲外・編集中は `false` で何もしない。
   */
  // 変更(別視点のレビュー): 引数は「なし」か「2 つとも」だけにしました(片方だけ渡すと、黙ってアクティブセルを編集していた)。
  /**
   * そのセル(引数なしの `startEditing()` はアクティブセル。片方だけは渡せない)の編集を始める(`F2`
   * と同じ。今の値でエディタを開く)。セルを単一選択にして見える位置へスクロールし、
   * フォーカスもエディタへ移す。始めたら `true`。編集できないセル(`readOnly` / `editable: false` /
   * `canEditCell` / checkbox 列 / グループ行 / ラベル行)・範囲外・編集中は `false` で何もしない。
   */
  startEditing: {
    (): boolean;
    (viewRowIndex: number, colIndex: number): boolean;
  };
  // 追加(1.10.0 / 入力行): 入力行の最初の編集できるセルへ移り、見える位置へスクロールする。
  /**
   * 入力行(`newRow`)の最初の編集できるセルへ移り、
   * 見える位置へスクロールしてフォーカスをグリッドへ移す(打つとそのまま入力行の編集が始まる。1.10.0
   * から)。移ったら `true`。入力行が無い(`newRow` が効いていない)・編集できる列が無いときは `false`
   * で何もしない。
   */
  focusNewRow: () => boolean;
  // 追加(1.10.0 の実アプリの点検 E1-03): 入力行の下書きを今すぐ行にする(保存のキーの前など)。
  /**
   * 入力行(`newRow`)の下書きを今すぐ行にする(`rows` の末尾へ足して `onRowsChange` 1 回。1.10.0
   * から)。キーボードの保存(`Ctrl+S` など、フォーカスがグリッドに残る操作)の前に呼ぶ。
   * 入力行を編集中なら、先にエディタを確定する(フォーカスはグリッドへ戻る)。行にしたら `true`。
   * 下書きが無い・入力行が無いときは `false`。
   */
  commitNewRow: () => boolean;

  // ── エクスポート ──
  // CSV 文字列を返します(純粋・副作用なし)。
  /** CSV 文字列を返す(純粋・副作用なし)。 */
  exportCsv: (options?: CsvExportOptions) => string;
  // exportCsv の結果をファイルとしてダウンロードします(Blob + 一時 anchor の DOM 副作用)。
  //   bom は未指定時 true(Excel 互換)。filename 既定 'export.csv'。
  /**
   * `exportCsv` の結果を `.csv` としてダウンロード(`filename` 既定 `'export.csv'`、`bom` 既定
   * `true`)。
   */
  downloadCsv: (filename?: string, options?: CsvExportOptions) => void;
  // 追加(imperative API: getExportData): エクスポート用の整形済みデータ(列メタ + 2 次元セル)を返します
  //   (純粋・副作用なし)。scope / 列順 / フィルター・ソート適用は exportCsv と同一規則です。xlsx 等の
  //   生成は consumer 側で任意のライブラリ(exceljs / hucre / SheetJS …)を使って行います(本ライブラリは
  //   Excel ライブラリを同梱しません)。複数シートは consumer 側で本メソッドを scope 別 / グリッド別に
  //   呼び出して組み立てます(グリッドは「1 表」を返すプリミティブに徹します)。
  /** 列メタ + 2 次元セルの、シリアライズ非依存な整形済みデータを返す(純粋・副作用なし)。 */
  getExportData: (options?: GridExportOptions) => GridExportData;

  // ── 状態の保存 / 復元 ──
  // 永続化対象(手動リサイズ幅 / フィルター / ソート / 列メタ=可視・順序・ピン)のスナップショット
  //   (GridState v2)を返します(純粋・副作用なし・read-only)。列メタは columns prop から配列順で抽出
  //   します。返り値は新規オブジェクト/配列で、そのまま JSON.stringify して保存できます。
  /**
   * 永続化対象(手動リサイズ幅 / フィルター / ソート)のスナップショット `GridState`
   * を返す(純粋・副作用なし)。新規オブジェクトなのでそのまま `JSON.stringify` して保存できる。
   */
  getState: () => GridState;
  // getState のスナップショット(または一部のスライスだけ)を適用します。外部入力は内部で防御的に正規化され、
  //   渡されたスライスだけを 幅 reset / フィルター一括 / ソート set の dispatch(1 イベント = 1 再レンダー)で反映します
  //   (dogfood DU-06。今の columns に無い列のキーは捨てる = DF-04)。
  //   clientSide / serverSide 双方に効きます(SSRM では filters/sort 変化がクエリへ載り再取得)。
  //   列メタ(columns)は onColumnsChange が指定されているときのみ、現 columns へ key ベースでマージして
  //   onColumnsChange 経由で反映します(未指定時はスキップ=幅/フィルター/ソートのみ。v1 完全互換)。
  //   v1 保存値(columns フィールド無し)も読めます(列メタは触りません)。
  /**
   * `getState()` の値を適用する。**渡したスライスだけを変え、省略した(`undefined` の)
   * スライスは今のまま残す**(`{ sort }` だけなら列幅とフィルターはそのまま。`filters` も
   * `globalText` / `columnFilters` の片方だけ渡せる。引数の型は `GridStatePatch`)。
   * 外部入力は内部で防御的に正規化され(形の合わない列フィルターは捨てる)、**今の `columns`
   * に無い列の幅 / 列フィルター / ソートも捨てる**(開発時に警告。列定義を渡してから呼ぶ。
   * 自動グループ列などグリッドが足す列の幅は残す。捨てても今の状態と変わらなければ `onStateChange`
   * は呼ばないので、列を消した後の古い保存状態は `applyState` の後の `getState()`
   * の値で保存し直す)。1 回の再描画で反映し(フィルターと並べ替えを一度に渡しても、
   * 並べ替えだけの画面を挟まない)、直後の `getState()` は渡した値を返す。clientSide / serverSide
   * 双方に効く(SSRM は `filters`/`sort` 変化がクエリへ載り再取得)。
   */
  applyState: (state: GridStatePatch) => void;

  // ── 行選択(チェックボックス選択。getSelectedRows()=セル範囲由来とは別物)──
  // 現在の行選択記述子を返します(include/exclude)。
  /** 現在の行選択記述子(`RowSelectionModel`)。 */
  getRowSelection: () => RowSelectionModel;
  // 行選択記述子を設定します(controlled 時は onRowSelectionChange 経由で親へ委譲)。
  /**
   * 行選択記述子を設定。controlled 時は `onRowSelectionChange` 経由で親へ委譲(内部 state
   * は書かない)。
   */
  setRowSelection: (model: RowSelectionModel) => void;
  // 選択されている行キーの配列です。include はそのまま、exclude は現在の全行から
  //   除外を差し引いて列挙します(SSRM はロード済みキーのみ)。
  /**
   * 選択中の行キー配列。`include` はそのまま O(選択数)、`exclude`
   * は現在の全行から除外を差し引いて列挙(O(行数))。serverSide はロード済みキーのみ。
   */
  getSelectedRowKeys: () => GridRowKey[];
  // 選択されている行データです(SSRM はロード済み行のみ)。大規模データでは行の探索が
  //   必要なため、キーだけで足りる場合は getSelectedRowKeys を推奨します。
  /**
   * 選択中の行データ。行の探索が要るため O(行数)。キーで足りるなら `getSelectedRowKeys()` を推奨。
   * serverSide はロード済み行のみ。
   */
  getSelectedRowData: () => T[];
  // 選択件数です(exclude 時は 総行数 − 除外数 で一定コスト)。
  /** 選択件数。`exclude` は 総行数 − 除外数 で一定コスト。 */
  getSelectedRowCount: () => number;
  // 指定キーが選択中かを O(1) で判定します。
  /** 指定キーが選択中かを O(1) 判定。 */
  isRowSelected: (rowKey: GridRowKey) => boolean;
  // 全行を選択します(exclude モード=キーを列挙しません)。
  /** 全行を選択(exclude モード=キーを列挙しない)。 */
  selectAllRows: () => void;
  // 行選択をすべて解除します。
  /** 行選択をすべて解除。 */
  clearRowSelection: () => void;

  // ── undo / redo(編集履歴)──
  // 直近のグリッド編集(セル編集 / ペースト / renderCell の setValue)を取り消します。
  //   キーボードの Ctrl/Cmd+Z と同じ操作です。有効条件(enableUndoRedo(既定 on)+ clientSide +
  //   onRowsChange 指定 + readOnly=false)を満たさないときは no-op です。
  /** 直近のグリッド編集を取り消す(`Ctrl/Cmd+Z` 相当)。無効条件下・履歴が空のときは no-op。 */
  undo: () => void;
  // undo で取り消した編集をやり直します(Ctrl/Cmd+Shift+Z / Ctrl/Cmd+Y と同じ)。
  //   undo 後に新しい編集が入った時点で redo 系譜は破棄されます。
  /**
   * undo で取り消した編集をやり直す(`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` 相当)。undo
   * 後に新しい編集が入った時点で redo 系譜は破棄される。
   */
  redo: () => void;
  // undo / redo 可能か(履歴が空でなく、上記の有効条件を満たすか)を返します。
  /** `canUndo()` / `canRedo()`: undo / redo 可能かを返す(無効条件下では常に `false`)。 */
  canUndo: () => boolean;
  /** `canUndo()` / `canRedo()`: undo / redo 可能かを返す(無効条件下では常に `false`)。 */
  canRedo: () => boolean;
  // 編集履歴を破棄します(rows は変更しません)。rows を外部から大きく差し替える前などに
  //   明示的に呼べますが、外部差し替えはグリッド側でも自動検知して履歴を破棄します。
  /**
   * 編集履歴を破棄する(rows は変更しない)。rows
   * の外部差し替えはグリッド側でも自動検知して破棄するため、通常は呼ばなくてよい。
   */
  clearUndoHistory: () => void;
  // 追加(段階 2 DU-21): 外からの変更(行の削除ボタンなど)を「元に戻す」の履歴に積んでから onRowsChange へ渡します
  //   (rows を外から差し替えると履歴は消えるので、これまでは外の変更を元に戻せなかった)。
  /**
   * 外からの変更(行の削除ボタン / 一括更新など)を「元に戻す」の履歴に積んでから `onRowsChange`
   * へ渡す(`Ctrl/Cmd+Z` / `undo()` で戻せる)。`rows` を外から直接差し替えると履歴は消えるので、
   * 元に戻せるようにしたい変更はこれで渡す。`nextRows` は次の行の配列か、関数(`(prev) => next`。
   * `prev` は最後に渡した行で、続けて呼んでも重なる。1.1.0 から)。`undoable: false`(1.1.0 から)
   * は履歴に積まず、今の履歴も消さない(株価のような外からのライブの更新)。そのときの元に戻す /
   * やり直すは、外からの更新を残したままグリッドでの編集だけを取り消す / やり直す(行は
   * `rowKeyGetter` で対応づける。無いときは位置なので、行を足す / 消す更新では `rowKeyGetter`
   * を書く。`rowKeyGetter` が無い表で行の数が変わったときと、行キーが重なっているときは、1.0
   * と同じく編集の前の行をそのまま戻す = 外からの更新も戻る)。履歴が無効(`enableUndoRedo={false}` /
   * `readOnly`)なら積まずに `onRowsChange` へ渡す。`asSaved: true`(1.8.0 から)
   * は変更の追跡(`trackChanges`)で、渡した行を保存済みの値(サーバーの今の値)として取り込む:
   * 未保存のセルは、今の値が渡した値と同じなら保存済みになって印が消え、
   * 違えば今の値を残して(渡した行に重ねて)渡した値を保存済みの値にする(取り消すと渡した値へ戻る)。
   * 未保存でないセルは渡した値になる。渡した行のうち今の行と同じもの(`===`)
   * はサーバーの値として扱わない(返った行だけを今の行に重ねて渡せる。1.10.0 から)。
   * 履歴には積まない(`undoable: false` と同じ。`trackChanges` が効いていないときも
   * `undoable: false` と同じ)。保存の応答の行・ほかの人の更新・取り直した行を渡すのに使う。
   * `onRowsChange` が無いとき・serverSide では何もしない(開発時に警告)。関数の形で同じ配列(`prev`)
   * を返したときは何もしない(履歴に積まず `onRowsChange` も呼ばない。1.14.0 から。
   * それまでは何も変わらない 1 回が履歴に積まれた)。
   */
  applyRows: (nextRows: T[] | ((prev: T[]) => T[]), options?: GridApplyRowsOptions | undefined) => void;
  // 追加(1.14.0 / エージェントの道具): 行のキー × 列のキーでセルの値をまとめて書きます(貼り付けと同じ規則。履歴は 1 回)。
  /**
   * 行キー × 列キーでセルの値をまとめて書く(1.14.0 から。AI エージェントの道具 `set_cells`
   * が使う)。`edits` は `GridCellValueEdit[]` = `{ rowKey, columnKey, value }[]`。
   * 規則は貼り付けと同じ: 書けないセル(`readOnly` / 列の `readOnly` / `editable: false` /
   * `canEditCell` / 計算列)は書かない。文字は列のパーサで読む(`'１,２００'` → `1200`。
   * 日付の列の読めない文字は貼り付けと同じく文字のまま書くので、断るには `strict: true` と
   * `validationMode: 'reject'`)。文字でない値は、
   * 組み込みのエディタの列では打った文字として読む(数・真偽は文字にして列のパーサへ、
   * 配列は複数選択の列では値の並び・ほかの列では「、」でつないだ文字)。ただし数の列の有限の数と
   * `Date` などのオブジェクトはそのまま、`custom` エディタの列はそのまま書く(`ctx.commit` と同じ)。
   * `null` は空(`Delete` と同じ)。select の列は候補の値か名前に合う値だけ(`allowFreeText` /
   * `loadOptions` の列はほかの文字も。1 つだけの配列はその値)、
   * 複数選択は値か名前の配列か区切りでつないだ文字。`validationMode: 'reject'`
   * の列で検査に通らない値・今と同じ値は書かない。
   * 書けるのは今の表示にある行(絞り込みで外れた行・閉じたグループの中・ラベル行・入力行は
   * `'notShown'`)と表示している列(`'noColumn'`)だけ。同じセルを 2 回書くと後の値。clientSide
   * はまとめて 1 回の `onRowsChange`(`Ctrl/Cmd+Z` 1 回で戻る。`trackChanges` の未保存の印も付く)、
   * serverSide は書き戻し(`dataSource.updateRows`。元に戻すは無い)。返り値
   * `GridSetCellValuesResult` = `{ written, skipped, marked, saved? }`、`skipped`
   * は書かなかったセルの `{ rowKey, columnKey, reason, message? }`(`reason` は `'notShown'` /
   * `'noColumn'` / `'readOnly'` / `'notOption'` = 候補に無い / `'invalid'` =
   * 検査で断られた(`message` に理由)/ `'unchanged'`)、`marked`
   * は書いたが入力の検査(`validationMode: 'mark'`)に掛かったセルの
   * `{ rowKey, columnKey, message }`(画面ではセルに印)、`saved` は serverSide
   * で書き戻したときだけの `Promise<boolean>`(保存できたら `true`、失敗して表の値を元に戻したら
   * `false`)。`options.dryRun: true` は書かずに同じ結果(`written` は書くセルの数)
   * を返す(確認の前に。serverSide も送らない)。1 つも書かなければ履歴にも積まない。`onRowsChange`
   * が無い表(serverSide は `updateRows` が無い表)はすべて `'readOnly'`。
   * 続けて呼ぶと(描き直す前でも)前の書き込みに重ねる。
   */
  setCellValues: (
    edits: readonly GridCellValueEdit[],
    options?: GridSetCellValuesOptions | undefined,
  ) => GridSetCellValuesResult;

  // ── 行グルーピング ──
  // 追加(grouping ④): 指定グループの開閉を設定します(collapsed: true = 折りたたみ)。
  //   groupKey は getGroupRows() の記述子(GridGroupRow.groupKey)から取得します。
  //   グルーピング無効時・未知キーの折りたたみ解除は no-op です。
  /**
   * 指定グループを開閉する(`collapsed: true` = 折りたたみ)。`groupKey` は `getGroupRows()`
   * の記述子から取得。同一イベント内の連続呼び出しも正しく積み重なる。
   */
  setGroupCollapsed: (groupKey: string, collapsed: boolean) => void;
  // 追加(grouping ④): すべてのグループを展開 / 折りたたみます(グルーピング無効時は no-op)。
  /** `expandAllGroups()` / `collapseAllGroups()`: すべてのグループを展開 / 折りたたむ。 */
  expandAllGroups: () => void;
  /** `expandAllGroups()` / `collapseAllGroups()`: すべてのグループを展開 / 折りたたむ。 */
  collapseAllGroups: () => void;
  // 追加(grouping ④): 全グループ行の記述子を DFS 順(表示順)で返します(開閉状態に
  //   関わらず全件。グルーピング無効時は空配列)。
  /**
   * 全グループ行の記述子(`GridGroupRow[]`)を DFS 順(表示順)で返す。開閉状態に関わらず全件。
   * 各記述子の `collapsed` は折りたたんでいるか(1.2.0 から)。折りたたまれた中の行を見せたいときは、
   * `columnKey` と `value` でグループを探して `setGroupCollapsed(groupKey, false)` を呼ぶ。
   */
  getGroupRows: () => GridGroupRow[];

  // ── 展開行(detail) ──
  // 追加(detail ②): 指定行キー(rowKeyGetter の値)の展開行を開閉します。detailRow 未指定・
  //   isExpandable が false の行への展開は no-op です。表示中でない行(フィルター除外 / 未ロード)の
  //   キーも状態としては保持され、表示されたときに開きます。
  /**
   * 指定行キー(`rowKeyGetter` の値)の展開行を開閉する。`isExpandable` が `false` の行は no-op。
   * 行がまだロードされていない / フィルターで除外中でもキーは保持され、
   * 表示可能になった時点で帯が出る。同一イベント内の連続呼び出しも正しく積み重なる。
   */
  setDetailRowExpanded: (rowKey: GridRowKey, expanded: boolean) => void;
  // 追加(detail ②): 展開中の行キーを返します(detailRow 未指定時は空配列)。
  /** 展開中の行キーを返す(`GridRowKey[]`)。 */
  getExpandedDetailRowKeys: () => GridRowKey[];
  // 追加(detail ②): すべての展開行を閉じます(展開はビューポート内の全行を開くと重いため
  //   「すべて開く」は提供しません。必要なら setDetailRowExpanded を行ごとに呼んでください)。
  /**
   * すべての展開行を閉じる。「すべて開く」
   * は提供しない(表示中の全行をまとめて開くと帯の合計高が大きくなりやすいため。必要なら
   * `setDetailRowExpanded` を行ごとに呼ぶ)。
   */
  collapseAllDetailRows: () => void;

  // ── 行ドラッグ並び替え ──
  // 追加(row-drag ③): rowKey の行を元配列の toIndex へ移動します(clientSide + onRowsChange 時のみ。
  //   enableRowDrag / ソート / フィルターの状態には依存しません)。onRowsChange(履歴ラッパ経由)
  //   → onRowMove の順に呼ばれます。未知のキー / 同一位置 / 範囲外は no-op です。
  /**
   * 指定行キーの行を元 `rows` 配列の `toIndex` へ移動する(clientSide + `onRowsChange` 指定時のみ。
   * `enableRowDrag` / ソート / フィルターの状態には依存しない。`canDropRow` は効かない)。
   * `onRowsChange`(履歴ラッパ経由 = undo 対象)→ `onRowMove` の順に呼ばれる。未知のキー / 同一位置 /
   * 範囲外は no-op。serverSide では開発時警告 + no-op。
   */
  moveRow: (rowKey: GridRowKey, toIndex: number) => void;

  // ── バリデーション ──
  // 追加(validation): validate 指定列 × 全ソース行のオンデマンド全走査です(保存前チェック用)。
  //   変更(数値の検査): number エディタの min / max / integer の列も対象です。
  //   invalid 表示は表示時導出のため状態を持たず、本メソッドは呼ばれた時だけ計算します
  //   (明示的な呼び出し = 明示的なコスト)。clientSide 専用で、serverSide は全行を保持しない
  //   ため空配列を返します(console.warn 付き)。
  /**
   * 検査のある列(`validate` か、number エディタの `min` / `max` / `integer`)×
   * 全ソース行をオンデマンドで全走査し、invalid セルの一覧(`GridInvalidCell[]` =
   * `{ rowKey, sourceRowIndex, columnKey, message }`)を返す。保存前チェック用。invalid
   * 表示は表示時導出のため状態を持たず、**呼ばれた時だけ計算**する(明示的な呼び出し =
   * 明示的なコスト)。**`showValidationMarks`
   * の表示状態と無関係に常に動作する**(マーク非表示中の送信前チェックに使える)。
   * 非表示列も対象(見えない列の不正値も検出)。clientSide 専用で、serverSide
   * は全行を保持しないため空配列 + `console.warn`。
   */
  getInvalidCells: () => GridInvalidCell[];

  // ── 変更の追跡(trackChanges。1.8.0)──
  /**
   * 未保存の変更(`GridChanges<T>` = `{ rows, rowCount, cellCount }`。
   * `trackChanges={{ rows: true }}` のときは足した行と消した行の `added` / `removed` / `addedCount`
   * / `removedCount` も。1.10.0 から。`trackChanges={{ baseline }}` のときもいつも入る = baseline
   * に無い行と baseline にあって今は無い行。1.13.0 から)を返す(1.8.0 から)。`rows`
   * は未保存のセルがある行の `GridChangedRow<T>` = `{ rowKey, row, original, columnKeys }` で、今の
   * `rows` の並び順。`row` は今の行、`original` は未保存の列だけを保存済みの値に戻した行、
   * `columnKeys` は未保存の列のキー(`columns` の順)。`onRowsChange` の中で呼んでも、
   * その変更を含む(親が受け取らなかった変更は含まない)。
   * 一覧は呼ぶたびに新しく作る(配列を書き換えてもグリッドに影響しない。`row` は `rows`
   * の行そのものなので書き換えない)。外したグリッドのハンドルでは外したときの一覧を返す。
   */
  getChanges: () => GridChanges<T>;
  /**
   * 保存済みにする(1.8.0 から)。省略ですべて、行のキーの配列でその行、`getChanges()`
   * の結果を渡すと送った値だけ(送った後に打ち直したセルは、
   * 送った値を保存済みの値にして未保存のまま残す)。`GridChangesSavedTarget<T>` =
   * `{ rows: { rowKey, row, columnKeys }[], added?, removed? }` の形なので(`added` / `removed` は
   * `trackChanges={{ rows: true }}` の足した行と消した行。1.10.0 から)、`rows`
   * を絞った一覧(一部の行だけ保存できたとき)や、`row`
   * をサーバーの行にした一覧(その値を保存済みの値にする)も渡せる(件数と `original` は見ない)。
   * 値は変えないので元に戻すの履歴に積まない。
   */
  markChangesSaved: (target?: readonly GridRowKey[] | GridChangesSavedTarget<T> | undefined) => void;
  /**
   * 未保存のセルを保存済みの値へ戻す(1.8.0 から)。`trackChanges={{ rows: true }}`
   * のときは足した行を消し、消した行を元の場所へ戻す(1.10.0 から)。省略ですべての行、配列でその行。
   * 1 回の変更として履歴に積み(`Ctrl/Cmd+Z` で戻せる)、`onRowsChange` を 1 回呼ぶ。
   * 戻すセルが無ければ何もしない。
   */
  revertChanges: (rowKeys?: readonly GridRowKey[] | undefined) => void;
  // 追加(1.13.0 / 差分の表示)
  /**
   * 差分の表示(`trackChanges` の `baseline`)で次の変更へ動く(1.13.0 から)。
   * 表示の順に変更のセル・追加の行・削除の行(`showRemoved`)を回り、端まで行ったら最初へ。
   * 変更のセルと追加の行ではアクティブセルを置き、削除の行は見える所へ動かして目印を付ける。
   * 動けたら `true`(変更が無い・差分の表示でないときは `false`。差分の表示でなければ開発時に 1
   * 回警告)。
   */
  goToNextChange: () => boolean;
  /** 同上で前の変更へ動く(端まで行ったら最後へ。1.13.0 から)。 */
  goToPrevChange: () => boolean;

  // ── serverSide(SSRM)──
  // 追加(batch 8): serverSide(dataSource)のソフトリフレッシュです。クエリ(フィルター/
  //   ソート/グローバル)を変えずにキャッシュを破棄し、スクロール位置を保ったまま現在の
  //   可視レンジを即時取り直します(`serverSideRefreshToken` を増やすのと同じ挙動の命令的版)。
  //   件数は到着ブロックの totalRowCount で追従します。clientSide(rows)では警告付き no-op です。
  /**
   * serverSide(`dataSource`)のソフトリフレッシュ。クエリ(フィルター/ソート/グローバル)
   * を変えずにキャッシュを破棄し、**スクロール位置を保ったまま現在の可視レンジを即時**(debounce
   * なし)取り直す。件数は到着ブロックの `totalRowCount` で追従。宣言的に扱いたい場合は同挙動の
   * `serverSideRefreshToken` prop もある(「serverSide モード」の節を参照)。clientSide(`rows`)
   * では警告付き no-op。
   */
  refreshServerSide: () => void;
  // 追加(監査 C-7): 失敗中のブロックだけを取り直します(エラーバーの「再試行」の命令的版)。
  //   失敗ブロックはスクロールでは自動再要求しなくなったため、独自 UI からの再試行口として公開します。
  /**
   * serverSide(`dataSource`)で取得に失敗中のブロック**だけ**を即時取り直す(エラーバーの「再試行」
   * と同じ。キャッシュ済みブロックには触れない)。失敗ブロックはスクロールでは自動再要求しないため、
   * 独自のエラー UI から再試行させたい場合に使う。失敗が無ければ何もしない。clientSide(`rows`)
   * では警告付き no-op。
   */
  retryServerSideLoads: () => void;

  // ── UI パネル(FM-3)──
  // フィルター管理パネル(FM-1: 適用中の列フィルターの一覧 / ジャンプ編集 / 個別・全クリア /
  //   追加)を開きます。enableColumnFilter=false のときは何もしません。列メニューの
  //   「フィルターを管理…」/ 既定トップバーの Filters chip クリックと同じパネルです。
  //   getContextMenuItems から呼べば「右クリック → フィルターを管理…」の導線を利用側で
  //   作れます(API_REFERENCE のコンテキストメニュー節のレシピ参照)。
  //   変更(UP-1): パネルは統合ツールパネル(フィルター / 列 / 並び替えのタブ切替)になり、
  //   本 API はその「フィルター」タブを開きます(既に開いていればタブ切替のみ)。
  /**
   * フィルター管理パネル(適用中の列フィルターの一覧 / 該当列へジャンプして編集 / 個別・全クリア /
   * 追加)を開く。`enableColumnFilter=false` のときは何もしない。列メニューの「フィルターを管理…」/
   * 既定トップバーの **Filters chip クリック**(`enableColumnFilter=true` 時にクリック可能)
   * と同じパネル。
   */
  openFilterManager: () => void;
  // フィルター管理パネルを閉じます(開いていなければ何もしません)。
  //   変更(UP-1): 統合ツールパネルが「フィルター」タブを表示中のときだけ閉じます
  //   (別タブ表示中のパネルは巻き込みません)。
  /** フィルター管理パネルを閉じる(開いていなければ何もしない)。 */
  closeFilterManager: () => void;
  // 追加(F-2): セル内検索。
  /**
   * 検索バーを開く(`find` が無効なら何もしない)。`query` を渡すとその文字列で検索し、
   * 先頭のヒットへ移動する。省略時は空の欄で開く(閉じると探す文字は消える。
   * 開いているときは今の文字のまま)。`{ query?, replace? }`(`GridFindOpenOptions`)も渡せて、
   * `replace: true` で置換の段も開く(置換が使える表だけ。1.12.0 から)。
   * 開いているときに呼ぶと検索の欄へフォーカスを移す(1.12.0 から)。
   */
  openFind: (query?: string | GridFindOpenOptions) => void;
  /** 検索バーを閉じる(クエリとヒットの強調が消える。開いていなければ何もしない)。 */
  closeFind: () => void;
  // 追加(1.18.0 / 画面で書けるメモ): セルのメモの画面を開きます(引数なしはアクティブセル。Shift+F2 と同じ)。
  /**
   * セルのメモの画面を開く(`cellNotes` / `onCellNotesChange` の表。1.18.0 から)。
   * 引数を省くとアクティブセル(`Shift+F2` と同じ)。結合したセルは左上のセルのメモ。開いたら
   * `true`、開けない(データの行でない・合成列・メモが無くて書けない表・編集中・範囲外)ときは
   * `false`。ほかのページの行はページを替えてから開く。
   */
  openCellNote: (viewRowIndex?: number, colIndex?: number) => boolean;
  /** 次のヒットへ(循環)。カレントのヒットへアクティブセルとスクロールが追従する。 */
  findNext: () => void;
  /** 前のヒットへ(循環)。 */
  findPrev: () => void;
  /**
   * 今のヒットのセルを `text` で置換して、そのセルより後ろのヒットへ移る(`find={{ replace: true }}`
   * で置換が使えるときだけ。1.12.0 から)。戻り値は置換した数と飛ばした数(`GridFindReplaceResult` =
   * `{ replaced, skipped }`。変更できないセルは飛ばす)。`openFind({ query })`
   * の直後は検索が終わるまで当たりが無く 0 件(`onFindChange` で件数が出てから呼ぶ)。
   */
  replaceNext: (text: string) => GridFindReplaceResult;
  /**
   * 今の検索の文字をすべて `text` で置換する(1 回の変更 = 元に戻すも 1 回。1.12.0 から)。
   * すべての行を時間で分けて調べ、終わったら置換した数と飛ばした数で解決する
   * `Promise<GridFindReplaceResult>` を返す。
   * 途中で検索バーを閉じた・表が変わり続けたなどでやめたときは何も書かずに
   * `{ replaced: 0, skipped: 0 }`。
   */
  replaceAll: (text: string) => Promise<GridFindReplaceResult>;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループを開く / 閉じる。
  /**
   * 指定したグループを開く(`true`)/ 閉じる(`false`。1.6.0 から)。開閉できない(`collapsible` の無い)
   * グループと、無いキーのときは何もせず開発時に警告する。今の開閉は
   * `getState().closedColumnGroups`(閉じているグループのキー)で読める。
   */
  setColumnGroupOpen: (groupKey: string, open: boolean) => void;
  // 追加(1.9.0 / ツリーデータ): 木の行を開く / 閉じる・すべて開く / 閉じる・親を開いてその行までスクロール。
  /**
   * 指定した行を開く(`true`)/ 閉じる(`false`。1.9.0 から)。
   * 見えている子が無い行・無いキーのときは何もしない。開閉が変わったら `onTreeRowOpenChange`
   * を呼ぶ。
   */
  setTreeRowOpen: (rowKey: GridRowKey, open: boolean) => void;
  /**
   * すべての行を開く(1.9.0 から)。`onTreeRowOpenChange` は呼ばない。
   * 絞り込みの間は絞り込みの間の開閉だけを変える。
   */
  expandAllTreeRows: () => void;
  /**
   * すべての行を閉じる(1.9.0 から)。`onTreeRowOpenChange` は呼ばない。
   * 絞り込みの間は絞り込みの間の開閉だけを変える。
   */
  collapseAllTreeRows: () => void;
  /**
   * 閉じた親を開いて(開いた行ごとに `onTreeRowOpenChange`)、その行までスクロールする(1.9.0 から)。
   * `options.columnKey` を渡すと、見せた後にその行のその列のセルを選ぶ(アクティブセル。
   * キーボードで続けて操作するなら続けて `focus()`)。
   * 絞り込みで外れた行・無いキーのときは何もしない。差分の表示の削除の行(`showRemoved`)のキーでは、
   * その行までスクロールして目印(`.ssg-body-row--change-target`)を付けるだけで、
   * セルは選ばない(1.13.0 から)。ツリーデータでない表でも、見えている行ならスクロールする。
   * 行グルーピングで閉じたグループの中の行は、そのグループ(と上のグループ)を開いて見せる(1.14.0
   * から)。開閉は次の描画で並びに入るので、同じ処理の中で続けて `getViewRowIndex` / `selectCell`
   * を呼ぶと前の並びで答える(見せてから選ぶときは `columnKey` を使う)。
   */
  revealRow: (rowKey: GridRowKey, options?: GridRevealRowOptions | undefined) => void;
};

// 追加(1.9.0 の点検 T1-01 / T4-07): revealRow のオプション。
export type GridRevealRowOptions = {
  // 見せた後にその行のこの列のセルを選ぶ(アクティブセルにする。無い列のキーなら選ばずにスクロールだけ)。
  columnKey?: string | undefined;
};

// 追加(THEME-2): グリッド全体の密度プリセットです。'standard' が従来既定と同値。
//   rowHeight / headerHeight の既定値と寸法トークン(styles.css の ssg-root--density-*)を
//   一括切替します。
export type GridDensity = 'compact' | 'standard' | 'comfortable';

// 追加(TH-DK-2): グリッドのカラーテーマです。'auto' は OS / ブラウザの配色設定
//   (prefers-color-scheme)へ追従します。Mantine / HeroUI 等のクラスベース dark 運用では、
//   利用側のカラースキーム(useMantineColorScheme 等)の解決値を 'light' | 'dark' で
//   渡す使い方が本命です。
// 変更(段階 2 DU-13): 'class' = ページの祖先の class="dark" / data-theme="dark" を CSS だけで見てダークにする
//   (Tailwind / next-themes / shadcn の <html class="dark">。サーバーの描画から正しい色)。
export type GridTheme = 'light' | 'dark' | 'auto' | 'class';
// 追加(F-3): 条件付き書式ヘルパー(GridColumn.conditionalFormat)の型です。既定セルの描画に、値の「量」(データバー)/
//   「量 or 基準からの向き」(カラースケール)/ 「状態」(チップ)を重ねます。min / max は省略時にビュー行から自動集計。
//   表示だけで、CSV / TSV / クリップボード / getExportData / ソート / フィルターには影響しません。
/** データバー(値の大きさを背景の帯で示す)。`conditionalFormat.dataBar` の設定。 */
export type GridDataBarFormat = {
  /** 帯の下限。省略時はビュー行(フィルター / ソート適用後。SSRM はロード済み範囲)の数値の最小値。 */
  min?: number | undefined;
  /** 帯の上限。省略時はビュー行の数値の最大値。 */
  max?: number | undefined;
  /** 帯の色(CSS 色)。省略時はトークン `--ssg-cf-bar`。 */
  color?: string | undefined;
  /** 負の値の帯の色(CSS 色)。省略時はトークン `--ssg-cf-bar-negative`。 */
  negativeColor?: string | undefined;
  /** `false` で値の文字を出さず帯だけにする(既定 `true`)。 */
  showValue?: boolean | undefined;
};
/** カラースケール(値に応じてセル背景を段階的に染める)。`conditionalFormat.colorScale` の設定。 */
export type GridColorScaleFormat = {
  /**
   * `'sequential'`(既定): 1 色相の淡 → 濃(量)。`'diverging'`: `mid` を中立色に、負側 / 正側を別の色相で
   * 濃くする(基準からの向き)。
   */
  type?: 'sequential' | 'diverging' | undefined;
  /** 下限。省略時はビュー行の数値の最小値。 */
  min?: number | undefined;
  /** `'diverging'` の中立点。省略時は `min < 0 < max` なら `0`、それ以外は `(min + max) / 2`。 */
  mid?: number | undefined;
  /** 上限。省略時はビュー行の数値の最大値。 */
  max?: number | undefined;
  /**
   * 色の段(CSS 色)。`'sequential'` は `[淡, 濃]`、`'diverging'` は `[負側, 中立, 正側]`。省略時はトークン
   * (`--ssg-cf-seq-min` / `--ssg-cf-seq-max`、`--ssg-cf-div-negative` / `--ssg-cf-div-mid` / `--ssg-cf-div-positive`)。
   */
  colors?: readonly string[] | undefined;
};
/** 状態チップの色味。アイコンとラベルを伴う(色だけで意味を運ばない)。 */
export type GridChipTone = 'neutral' | 'info' | 'good' | 'warning' | 'critical';
/** 状態チップ 1 つの指定。 */
export type GridChipSpec = {
  /** 色味(既定 `'neutral'`)。 */
  tone?: GridChipTone | undefined;
  /** ラベル。省略時はセルの表示文字列(`valueFormatter` 適用後)。 */
  label?: string | undefined;
  /** `false` でアイコンを出さない(既定 `true`)。 */
  icon?: boolean | undefined;
  /** 任意の色(CSS 色)。`tone` の色より優先。 */
  color?: string | undefined;
};
/** 値(`String(value)`)→ チップのマップ。値は色味の文字列か `GridChipSpec`。載っていない値はチップにしない。 */
export type GridChipMap = Readonly<Record<string, GridChipTone | GridChipSpec>>;
/** 条件付き書式(`GridColumn.conditionalFormat`)。複数を同時に指定できる(帯 + 背景色など)。 */
export type GridConditionalFormat<T, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  /** データバー。 */
  dataBar?: GridDataBarFormat | undefined;
  /** カラースケール。 */
  colorScale?: GridColorScaleFormat | undefined;
  /**
   * 状態チップ。値 → チップのマップか、セルのコンテキスト(`cellClassName` の関数版と同じ)から
   * チップを返す関数(`null` / `undefined` でチップにしない)。
   */
  chips?:
    | GridChipMap
    | ((ctx: CellStyleContext<T, F>) => GridChipTone | GridChipSpec | null | undefined) | undefined;
};
// 追加(F-2): セル内検索のオプションです。
export type FindOptions = {
  // Ctrl/Cmd+F で検索バーを開く(グリッドにフォーカスがあるときだけ。既定 true。false でブラウザ標準の検索に譲る)。
  shortcut?: boolean | undefined;
  // 大文字小文字を区別する(既定 false)。
  caseSensitive?: boolean | undefined;
  // 追加(1.12.0): 置換(検索バーの置換の段・Ctrl+H・ハンドルの replaceNext / replaceAll)。既定 false。serverSide の表と
  //   読み取り専用の表では出さない。
  replace?: boolean | undefined;
};
// 追加(1.12.0): ハンドルの openFind のオプションです(文字列を渡す形は 1.11 までと同じ = query)。
export type GridFindOpenOptions = {
  // その文字で探す(省略は前の文字のまま)。
  query?: string | undefined;
  // 置換の段も開く(`find={{ replace: true }}` の表だけ)。
  replace?: boolean | undefined;
};
// 追加(1.12.0): 置換の結果(置換した数 / 変更できないため飛ばした数。どちらも当たりの数)。
export type GridFindReplaceResult = { replaced: number; skipped: number };
// 追加(F-2): onFindChange の引数です。
export type FindChangeParams = {
  query: string;
  matchCount: number;
  // 0 始まりのカレント(ヒットなしは null)。
  currentIndex: number | null;
  open: boolean;
  // 追加(1.2.0 / G-15): ヒットを 10,000 件で打ち切ったか(組み込みのバーの「10000+」の「+」)。
  // 変更(1.2.0 の見直し QG-5): 省略可(グリッドはいつも入れる)。利用側が自分で作った値(useState の初期値など)を
  //   上げた後も型エラーにしないため(onScroll の atBottom と同じ)。
  truncated?: boolean | undefined;
};

// 追加(motion-0): モーション(アニメーション / トランジション)の有効化です。'auto' は OS / ブラウザの
//   prefers-reduced-motion: reduce を尊重して 'on' / 'off' に解決します(logic/motion.ts)。
export type GridMotion = 'auto' | 'on' | 'off';

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-07): ポップアップ(列メニュー / 列フィルター / 右クリックメニュー / select の候補 /
//   ツールパネル / フィルハンドルのメニュー / ツールチップ / ドラッグのゴースト)を描く場所です(core utils/popupContainer)。
/**
 * ポップアップを描く場所(`popupContainer`)。`'auto'` はグリッドを囲むダイアログ(`<dialog>` / `popover` /
 * `aria-modal="true"` / `role="dialog"` / `role="alertdialog"`)の中、無ければ `document.body`。`'body'` はいつも
 * `document.body`。要素ならその中。関数はグリッドの要素を受け取って描く場所を返す(`null` / `undefined` なら
 * `document.body`。ポップアップを描くたびに呼ぶ)。
 */
export type GridPopupContainer =
  | 'auto'
  | 'body'
  | HTMLElement
  | ((gridElement: HTMLElement) => HTMLElement | null | undefined);

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08): グローバルフィルターが照らし合わせる文字です。
/**
 * グローバルフィルターが照らし合わせる文字(`globalFilterMatch`)。`'value'` はセルの値の文字(1.0 までと同じ)、
 * `'display'` は画面の文字(列の `valueFormatter` の結果。無い列は値の文字)、`'both'` はどちらか。
 */
export type GridGlobalFilterMatch = 'value' | 'display' | 'both';

// 追加: データ投入時に全列幅を内容へ自動フィットさせる発火モードです。
//   'onMount'      = 初回にデータが載った一度きり。
//   'onDataChange' = rows(参照)が変わるたび(= データ差し替えのたび)。手動リサイズは上書きされます。
//   false(既定)   = 何もしません。列個別の除外は列の suppressAutoSize(+ 固定 width)で行います。
//   計測は列メニュー「すべての列の幅を自動調整」と同一エンジンで、suppressAutoSize / autoHeight 列は
//   除外されます。serverSide(dataSource)では未ロード行を測れないため無効です(clientSide 限定)。
export type AutoSizeColumnsMode = 'onMount' | 'onDataChange' | false;

// 追加(scrollHint): スクロール位置インジケーターの表示トリガーです。
//   'scroll'(既定) = スクロール中のみ表示し、停止後およそ 1 秒でフェードアウトします。
//   'hover'         = グリッド(スクロールコンテナ)へのポインタホバー中 + スクロール中。
//   'always'        = 常時表示。
export type ScrollHintTrigger = 'scroll' | 'hover' | 'always';

// 追加(scrollHint): renderHint コールバックの引数です。
//   rowIndex は対象の表示行 index(0 始まり。フィルター/ソート/グルーピング適用後のビュー空間)、
//   rowData はその行データです。SSRM の未ロード行と、グルーピングのグループ行では rowData が
//   undefined になります(その場合ライブラリは行番号のみの既定表示へフォールバックします)。
export type ScrollHintRenderArgs<T> = {
  rowIndex: number;
  rowData: T | undefined;
};

// 追加(scrollHint): スクロール位置インジケーターの設定です。
//   大量行(特に 100 万行級)ではスクロールバー 1px の移動が数百〜数千行に相当し、移動中に
//   「今どの行にいるか」を見失います。scrollHint はスクロールバー脇の行番号バブルと
//   行目盛りルーラーで現在位置を示します。scrollHint={true} は全既定
//   ({ bubble: true, ruler: true, scrollbar: true, trigger: 'scroll', minRows: 0 })と同義です。
//   表示は「総行数 + スクロール位置」だけで駆動されるため clientSide / SSRM の全構成で動作します。
/**
 * スクロール位置インジケーターの設定です(`scrollHint` prop。`true` は全項目既定値と同義)。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「スクロール位置インジケーター」節と同じ内容です。
 */
export type ScrollHintOptions<T = unknown, F extends GridFrameworkTypes = GridFrameworkTypes> = {
  // 行番号バブル(スクロールバー脇に「行 N / 総行数」+ 任意の列値)。既定 true。
  /**
   * 行番号バブルの表示。
   *
   * @defaultValue `true`
   */
  bubble?: boolean | undefined;
  // 行目盛りルーラー + トラックホバー時のジャンプ先プレビュー。既定 true。
  /**
   * ルーラー + ジャンプ先プレビューの表示。
   *
   * @defaultValue `true`
   */
  ruler?: boolean | undefined;
  // カスタム縦スクロールバー(専用ガターに常時表示のトラック + 最小 30px サム)。既定 true。
  //   macOS のオーバーレイスクロールバーは自動で消え、大量行ではサムが極小になり「掴む場所」を
  //   見失うため、ヘッダー下から始まる専用ガターへ自前スクロールバーを描画します(ドラッグ /
  //   クリックジャンプ / ホイール対応)。有効時はネイティブ縦スクロールバーを非表示化します
  //   (Chromium / WebKit。Firefox はネイティブ縦バーが残りますがガター操作は有効)。
  //   false でネイティブバーのまま(バブル等は疑似サム位置に表示)。
  /**
   * カスタム縦スクロールバー(専用ガター・常時表示)。`false`
   * でネイティブバーのまま(バブル等は疑似サム位置に表示)。
   *
   * @defaultValue `true`
   */
  scrollbar?: boolean | undefined;
  // 表示トリガー。既定 'scroll'。
  /**
   * バブル / ルーラーの表示トリガー(スクロールバー自体は常時表示)。`'scroll'` =
   * スクロール中のみ(停止約 1 秒でフェードアウト)/ `'hover'` = グリッドホバー中 + スクロール中 /
   * `'always'` = 常時。
   *
   * @defaultValue `'scroll'`
   */
  trigger?: ScrollHintTrigger | undefined;
  // データ量ゲート: 表示行数(フィルター/グルーピング適用後のビュー行数。SSRM はサーバー総行数)が
  //   この値未満の間、scrollHint 全体(バブル / ルーラー / カスタムスクロールバー)を自動 OFF にして
  //   ネイティブスクロールバー表示のまま保ちます。既定 0(常時有効 = 従来挙動)。
  //   小規模データではヒントがノイズになるため、例えば 100 を指定すると「データが増えたときだけ
  //   出る」挙動になります。注意: scrollbar 有効時はしきい値またぎでガター余白が付け外しされる
  //   ため、フィルター等で行数が変動する画面では僅かなレイアウトシフトが起きます。
  /**
   * **データ量ゲート**。表示行数(フィルター / グルーピング適用後のビュー行数。SSRM
   * はサーバー総行数)がこの値未満のあいだ、scrollHint 全体(カスタムスクロールバー含む)を自動 OFF
   * にしてネイティブスクロールバー表示のままにする。`0` = 常時有効(従来挙動)。
   *
   * @defaultValue `0`
   */
  minRows?: number | undefined;
  // 簡易カスタム: 行番号に添えて表示する列 key(GridColumn.key = 行オブジェクトのフィールド名)。
  //   SSRM の未ロード行では値が手元にないため、行番号のみへ自動フォールバックします。
  /** 行番号に添えて表示する列 key(= 行オブジェクトのフィールド名)。 */
  hintColumn?: string | undefined;
  // 完全カスタム(hintColumn より優先): 行番号に添える表示内容を組み立てます。
  //   null / undefined を返すと行番号のみの既定表示へフォールバックします。
  /**
   * 表示内容の完全カスタム(`hintColumn` より優先)。`null` / `undefined`
   * を返すと行番号のみの既定表示。
   */
  renderHint?: ((args: ScrollHintRenderArgs<T>) => F['node']) | undefined;
};

/**
 * `SpreadsheetGrid` の props です(React 版では `ref` prop が加わります)。
 *
 * 各フィールドの説明は React 版パッケージ `@ishibashi0112/spreadsheet-grid` に同梱の `API_REFERENCE.md`
 * の「SpreadsheetGrid props」表と同じ内容です。
 * 説明中の「〜節」「下記」は同ファイル内の節を指します。
 */
// 変更(段階 2 DU-27): L は labelRow のラベル行の型です(LabelRowOptions。isLabelRow の型ガードから推論。既定は T)。
export type SpreadsheetGridProps<T, F extends GridFrameworkTypes = GridFrameworkTypes, L extends T = T> = {
  // 追加(imperative API #1): React 19 の ref-as-prop。命令的ハンドル(SpreadsheetGridHandle)を受け取ります。
  //   forwardRef は使いません(React 19 で deprecated 予定のため。React 18 のときだけ React 版の withRefProp が包む = 2026-10-28)。状態は controlled のまま、prop で
  //   表現できない一発操作(スクロール/選択操作/CSV)だけをハンドルで提供します。
  //   注記(非依存化 ①): ref prop は React 固有のため core には持たず、model/gridTypes.ts(React 束縛)が付与します。
  // 追加(state #2): 永続スライス(手動リサイズ幅 / フィルター / ソート / 列メタ=可視・順序・ピン)が
  //   実際に変化したときに、最新の GridState(v2)を渡して呼ばれる通知口です。consumer はこれを保存
  //   タイミングの signal にできます(例: localStorage への自動保存)。発火規約:
  //   - 列リサイズ / 選択のドラッグ中は確定まで保留し、確定後に 1 回だけ評価します(毎フレーム発火しない)。
  //   - 初回マウントでは発火しません(初期状態は通知対象外)。
  //   - 前回通知と構造等価(永続スライス + 列メタが不変)なら発火しません(activeCell 等の一時 UI では
  //     発火しない)。列の可視 / 順序 / ピン変更でも発火します(columns prop 変化を監視)。
  //   - applyState による反映も「状態変化」として発火します(復元直後に同値を 1 回保存する可能性あり)。
  //   毎レンダーで新しいインライン関数を渡しても問題ありません(latest-ref 経由で読むため再評価しません)。
  /**
   * 永続スライス(手動リサイズ幅 / フィルター / ソート。ページ送りのページと 1 ページの行の数も
   * = 1.15.0 から)が**実際に変化したとき**に最新 `GridState` を渡して呼ばれる。保存タイミングの
   * signal(例: localStorage 自動保存)。発火規約は「状態の保存 / 復元」節を参照。
   */
  onStateChange?: ((state: GridState) => void) | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 H-04): 行グルーピングの列(各列の rowGroup)と折りたたんだグループ(collapsedGroups)を
  //   getState / onStateChange / applyState / initialState の対象に入れます(既定 false = 1.1 までと同じく入れない。グループの
  //   開閉で onStateChange が呼ばれるようになるため選べる形にした)。
  /**
   * 行のグループ化(各列の `rowGroup`)と折りたたんだグループ(`collapsedGroups`)を状態に入れる(1.2.0
   * から)。`getState()` / `onStateChange` の値に入り(グループの開閉でも `onStateChange`
   * が呼ばれる)、`applyState` / `initialState` / `restoreColumnsFromState` で戻る。既定は 1.1
   * までと同じく入れない。詳細は「状態の保存 / 復元」節。
   *
   * @defaultValue `false`
   */
  includeGroupingInState?: boolean | undefined;
  // 追加(段階 2 DU-12): 状態の初期値です(最初の 1 回 = マウント時だけ使う)。これまでは最初の描画の後に applyState を
  //   呼ぶしかなく、SSRM はまず条件なしで取りに行き、サーバーの描画には URL から戻した絞り込みが載らなかった。
  //   列メタ(columns)は columns prop の側で決めるので受けません。
  /**
   * 状態(列幅 / フィルター / ソート。ページ送りの `page` / `pageSize` も = 1.15.0 から)
   * の初期値。**最初の 1 回(マウント時)だけ**使い、後から変えても今の状態は変わらない(変えるときは
   * `applyState`)。最初の描画・サーバーの描画(SSR)・serverSide の最初の `getRows`
   * から効き(clientSide で 5 万行を超える表のグローバルフィルター `filters.globalText` だけは、
   * 時間を分けて評価するので最初の描画の少し後に効く)、`getState()` もその値を返す。マウント時は
   * `onStateChange` / `onFiltersChange` / `onSortChange` を呼ばない。`getState()`
   * の値をそのまま渡せる(列メタの `columns` は使わない。列の並び / 表示 / 固定は `columns` prop
   * で決める。保存した値から戻すときは `restoreColumnsFromState(columns, saved)`
   * で作った配列を渡す。並び / 表示 / 固定が `columns` prop と見た目で違うときだけ開発時に警告)。
   * 今の `columns` に無い列の幅 / フィルター / ソートは捨てる(開発時に警告)。URL
   * のクエリや保存した状態から戻すときに使う。
   */
  initialState?: Omit<GridStatePatch, 'columns'> | undefined;
  // 追加(change-callbacks): フィルター / ソートの状態が**実際に変化したとき**だけ、そのスライスの複製を渡して
  //   呼ばれます(onStateChange は列幅 / 列メタの変更でも呼ばれるため、フィルター / ソートだけを追いたい用途
  //   ── 例: 記述子から WHERE / ORDER BY を組み立てる ── 向け)。規約は onStateChange と同じ
  //   (初回マウント非発火 / 構造等価なら非発火 / applyState でも発火)。ドラッグ中保留は無い(フィルター /
  //   ソートはドラッグで変わらない)。manualFiltering / manualSorting でも従来どおり発火します。
  /**
   * フィルター状態(`globalText` + `columnFilters`)が**実際に変化したとき**だけ、
   * そのスライスの複製を渡して呼ばれる。`onStateChange` は列幅 / 列メタでも呼ばれるため、記述子から
   * WHERE を組み立てるなどフィルターだけを追いたい用途向け。規約は `onStateChange`
   * と同じ(初回非発火 / 同値非発火 / `applyState` でも発火)。
   */
  onFiltersChange?: ((filters: GridFilterState) => void) | undefined;
  /**
   * ソート状態が**実際に変化したとき**だけ、その複製を渡して呼ばれる(ORDER BY の組み立てなど)。
   * 規約は `onFiltersChange` と同じ。
   */
  onSortChange?: ((sort: GridSortState) => void) | undefined;
  // 追加(proposals ⑧): スクロールコンテナの scroll 通知です(passive リスナーに相乗り・
  //   rAF で 1 フレーム 1 回に間引き)。縦横どちらの変化でも発火します。source は
  //   GridScrollEventParams の注記を参照(双方向同期のループ防止用)。毎レンダーで新しい
  //   インライン関数を渡しても問題ありません(latest-ref 経由で読むため)。
  /**
   * スクロール位置の変化通知(rAF で 1 フレーム 1 回に間引き・縦横どちらの変化でも発火)。`params` は
   * `{ top, left, source, atBottom }`(px。`atBottom` は縦のスクロールが末尾にあるか = ハンドルの
   * `isAtBottom()` と同じ判定。1.2.0 から)。`source: 'api'` は `setScrollPosition` / `scrollTo*`
   * 系由来(と、スクロールの位置を縮めて写す大きな表で、
   * 行の増減のときに見ている行を保つための合わせ直し)、`'user'` はそれ以外(ホイール / ドラッグ /
   * キーボードのほか、絞り込みや行の高さの測り直しで表が縮み、ブラウザが位置を詰めた分も `'user'`
   * で届く)。2 グリッドの双方向スクロール同期は `source === 'user'`
   * のときだけ相手へ反映することでループを止められる。インライン関数可(latest-ref 経由)。
   */
  onScroll?: ((params: GridScrollEventParams) => void) | undefined;
  // 変更(DS-4 ②/①-3): rows を optional 化しました。dataSource(serverSide)指定時は rows 不要のため。
  //   clientSide でも SpreadsheetGrid 側で既定値(EMPTY_ROWS)を当てるため、未指定でも従来どおり動作します。
  // 変更(proposals ②): readonly 配列も受け付けます(グリッドは入力配列を破壊的に変更しないため。
  //   編集結果は onRowsChange が新配列で返します)。useMemo / filter 由来の readonly T[] を
  //   キャストなしで渡せます。
  /**
   * clientSide モードの行データ。readonly 配列も受け付ける(グリッドは入力配列を破壊的に変更しない。
   * 編集結果は `onRowsChange` が新配列で返す)。`dataSource` を指定した場合は無視され serverSide
   * モードになる(両者は排他)。
   */
  rows?: readonly T[] | undefined;
  // 追加(DS-4 ②): serverSide データ供給口です。指定時に serverSide モードへ切り替えます
  //   (rows と排他・dataSource 優先)。①-3 で本 prop を消費してモード分岐します。
  /**
   * serverSide(SSRM)モードのデータ供給口。指定すると可視窓近傍のブロックだけを `getRows`
   * で都度取得し、`rows` 系の clientSide パイプラインをバイパスする。`updateRows`(任意)
   * を持たせるとセル編集の書き戻し(楽観更新つき)が有効になる(「セル編集の書き戻し」節)。
   */
  dataSource?: ServerSideDataSource<T> | undefined;
  // 追加(stage ③): serverSide のソフトリフレッシュ用トークンです。値を増やすと、クエリ
  //   (フィルター/ソート/グローバル)を変えずにキャッシュを破棄し、現在の可視レンジをサーバから
  //   取り直します。スクロール位置は保持し、件数は到着ブロックの totalRowCount で追従します
  //   (queryKey 変化=結果総入れ替え→先頭リセットとは別物)。clientSide では無視されます。
  /**
   * serverSide のソフトリフレッシュ用トークン。値を増やすと、クエリ(フィルター/ソート/グローバル)
   * を変えずにキャッシュを破棄して現在の可視レンジをサーバから取り直す。スクロール位置は保持し、
   * 件数は到着ブロックの `totalRowCount` で追従する(clientSide では無視)。
   * 命令的に呼びたい場合は同挙動のハンドル `refreshServerSide()` を使う。
   */
  serverSideRefreshToken?: number | undefined;
  // 追加(1.5.0): serverSide の取り直し(条件の変化 / refreshServerSide() / serverSideRefreshToken)の間の見せ方です。
  //   'keep' は新しい行が届くまで前の行を薄くして見せ続けます(core controllers/serverSideRowModel の refetch: 'keep')。
  /**
   * serverSide で条件(ソート / 列フィルター / グローバルフィルター)が変わったときと、
   * 取り直し(`refreshServerSide()` / `serverSideRefreshToken`)のときの見せ方(1.5.0 から)。
   * `'skeleton'` は読み込み中の行(1.4 までと同じ)。`'keep'`
   * は新しい行が届くまで前の行を薄くして見せ続け(ルートに `.ssg-root--refetching`)、
   * 列見出しの下に動く線(`.ssg-refetch-bar`)を出し、表(`role="grid"`)に `aria-busy="true"`
   * を付ける。見えている範囲の新しい行がそろったら(そのブロックの取得に失敗したら)
   * 一度に差し替える(一部だけ新しい行が混ざらない)。
   * 前の行を見せている間は編集・貼り付け・削除・フィルハンドルをしない(行の位置が新しい結果と合わないため)。
   * 初めての取得と、前の行が無いときは読み込み中の行。保存中の書き込みがあるときは、
   * 決着してから取り直す(1.4 までと同じ)。色はトークン `--ssg-refetch-row-opacity` /
   * `--ssg-refetch-bar` / `--ssg-refetch-bar-track`。`motion` が `'off'` なら線は動かない。
   * clientSide では無視。詳細は「取り直しの間の見せ方」節。
   *
   * @defaultValue `'skeleton'`
   */
  serverSideRefetch?: 'skeleton' | 'keep' | undefined;
  // 追加(1.15.0 / 読み込み中の表示): 利用側が行を読み込んでいる間 true にします。行が無ければ骨組みの行(空の文言は出さない)、
  //   行があれば見えている所を薄くして列見出しの下に動く線(serverSideRefetch="keep" と同じ見た目)。表に aria-busy、ルートに
  //   .ssg-root--loading。行があるときは編集・貼り付け・削除・フィルハンドルを止める。
  /**
   * **読み込み中の表示**(1.15.0 から)。利用側が行を読み込んでいる間 `true` にする。
   * 行が無ければ本体に骨組みの行を出し(空の表の文は出さない)、
   * 行があれば見えている所を薄くして列見出しの下に動く線を出す(`serverSideRefetch="keep"`
   * と同じ見た目)。行がある間は編集・貼り付け・`Delete`・フィルハンドル・置換をしない。表に
   * `aria-busy`、既定の下部バーの件数の所は「読み込み中」。詳細は「読み込み中の表示(`loading`)」
   * 節。
   *
   * @defaultValue `false`
   */
  loading?: boolean | undefined;
  // 追加(1.15.0 / ページ送り): 見た目の行を pageSize ごとに区切り、下部バーの右にページ送りを出します。true は既定の設定
  //   (pageSize 50 / 表示件数 [20, 50, 100])。
  /**
   * **ページ送り**(1.15.0 から)。見た目の行を `pageSize` ごとに区切って 1 ページずつ見せ、
   * 既定の下部バーの右にページ送り(行の範囲・ページの番号・「表示件数」)を出す。`true` は既定(1
   * ページ 50 行・表示件数 `[20, 50, 100]`)。`GridPaginationOptions` =
   * `{ pageSize?, pageSizeOptions?, autoPageSize? }`。ハンドルの行の番号は全ページの通し番号。
   * 詳細は「ページ送り(`pagination`)」節。
   *
   * @defaultValue —(無効)
   */
  pagination?: boolean | GridPaginationOptions | undefined;
  // 追加(1.15.0 / ページ送り): ページか 1 ページの行の数が変わったとき(最初の描画では呼ばない)。
  /**
   * ページか 1 ページの行の数が変わったときに呼ばれる(1.15.0 から)。`GridPageInfo` =
   * `{ page, pageCount, pageSize, rowCount, firstRow }`(`page` は 0 始まり)。
   * 最初の描画では呼ばない。ページ送りのボタン・「表示件数」・ハンドル・絞り込みや並べ替えで 1
   * ページ目へ戻ったとき・行が減ってページを寄せたときに呼ぶ。
   */
  onPageChange?: ((info: GridPageInfo) => void) | undefined;
  // 追加(batch 9): serverSide の getRows が reject したときの通知です(abort は失敗扱いにせず
  //   通知しません)。利用側のトースト / ログ用で、グリッド内蔵のエラーバー(再試行 UI)とは
  //   独立に呼ばれます。毎レンダーで新しいインライン関数を渡しても問題ありません
  //   (latest-ref 経由で読むため)。clientSide では発火しません。
  /**
   * serverSide の `getRows` が reject したときの通知(abort は正常キャンセルのため通知しない)。
   * `params` は失敗した要求の view 空間レンジ `{ startIndex, endIndex }`。
   * グリッド内蔵のエラーバー(再試行 UI)とは独立に呼ばれる(利用側トースト / ログ用)。
   * インライン関数可(latest-ref 経由で読む)。
   */
  onServerSideLoadError?: ((
    error: unknown,
    params: ServerSideLoadErrorParams,
  ) => void) | undefined;
  // 追加(SSRM 書き戻し): serverSide の updateRows が reject したときの通知です。グリッド側は
  //   楽観更新をロールバック済みで、params.updates に失敗した行更新(rowKey / changes /
  //   previousRow)が入ります(利用側のトースト / リトライ導線用)。グリッド内蔵の保存失敗
  //   バーとは独立に呼ばれます。毎レンダーで新しいインライン関数を渡しても問題ありません
  //   (latest-ref 経由で読むため)。clientSide では発火しません。
  /**
   * serverSide の `dataSource.updateRows` が reject したときの通知。
   * グリッド側は楽観更新をロールバック済みで、`params.updates` に失敗して元に戻した行更新(`rowKey`
   * / `changes` / `previousRow`)が入る(利用側トースト / リトライ導線用。`changes`
   * は元に戻したセルだけで、後から同じセルを変えた編集で上書き済みの変更は入らない。`row`
   * は今の表示の行に元に戻した変更を当てた行で、同じ行の新しい編集の値を含む)。
   * グリッド内蔵の保存失敗バーとは独立に呼ばれる。インライン関数可(latest-ref 経由で読む)。
   * 詳細は「セル編集の書き戻し」節。
   */
  onServerSideWriteError?: ((
    error: unknown,
    params: ServerSideWriteErrorParams<T>,
  ) => void) | undefined;
  // 変更(proposals ②): readonly 配列も受け付けます(rows と同じ理由。出力側の
  //   onRowsChange / onColumnsChange は従来どおり mutable の新配列を返します)。
  /** 列定義の配列。readonly 配列も受け付ける。 */
  columns: readonly GridColumn<T, F>[];
  /** 行が変化したとき呼ばれる(rows を controlled にする)。 */
  onRowsChange?: ((nextRows: T[]) => void) | undefined;
  /**
   * 列が変化したとき呼ばれる。列メニューの固定切替はこれが指定されている場合のみ反映。
   * 列の並べ替え(ヘッダーのドラッグ / 列パネル)と `applyState` で渡る `nextColumns` は、
   * 配列順が固定列ごと(左固定 → 中央 → 右固定)に並べ直される(画面上の列順は変わらない。例:
   * 右固定列の後ろに宣言した列があると、右固定列が配列の末尾へ移る)。
   * 列メニューの固定切替は配列順を変えず `pinned` だけを更新する。指定が無いと、列メニューの固定 /
   * リセットと、ツールパネルの「列」タブの表示 /
   * 非表示・並べ替え・リセットは押せない(今の状態は見える)。
   * 押せない理由のツールチップは利用者向けの文(「この表では列の固定を変えられません」など。1.0.2
   * から。1.0.1 までは「onColumnsChange 未指定のため…」)。
   */
  onColumnsChange?: ((nextColumns: GridColumn<T, F>[]) => void) | undefined;
  /**
   * 安定した行キーを返す。React
   * では関数そのものも描くたびに同じものを渡す(コンポーネントの外で定義するか `useCallback`)。
   * 関数が変わると行の並びと、
   * それを使う集計を全行で作り直す(大きな表では親が描き直すたびに遅くなる)。
   *
   * @defaultValue index ベース
   */
  rowKeyGetter?: ((row: T, index: number) => GridRowKey) | undefined;
  // 追加(proposals ⑪): コピー(Ctrl/⌘+C の TSV)/ exportCsv / getExportData の対象行フィルタです。
  //   false を返した行は出力から除きます(行単位のみ。isWholeGridSelected の判定と貼り付けには
  //   影響しません)。ctx.viewRowIndex はフィルター / ソート適用後のビュー行 index
  //   (エクスポート scope 'raw' のみ rows 配列のソース index)、ctx.rowKey は rowKeyGetter の値です。
  //   既定は全行 true。用途: 表示上の詰め物行(プレースホルダ等)を出力から除くなど。
  /**
   * コピー(`Ctrl/Cmd+C` の TSV)/ `exportCsv` / `getExportData` の対象行フィルタ。`false`
   * の行は出力から**行ごと**除く(行単位のみ。全体選択かの判定と貼り付けには影響しない)。
   * `ctx.viewRowIndex` はフィルター / ソート適用後のビュー行 index(scope `'raw'` のみ rows
   * 配列のソース index)、`ctx.rowKey` は `rowKeyGetter` の値。用途:
   * プレースホルダ行など表示上の詰め物を出力から除く。
   *
   * @defaultValue 全行 true
   */
  isRowExportable?: ((
    row: T,
    ctx: { viewRowIndex: number; rowKey: GridRowKey },
  ) => boolean) | undefined;
  /**
   * 貼り付けが表の末尾より下へはみ出したとき、
   * 足りない行を作る新規行ファクトリ(はみ出した行数だけ呼ぶ)。
   * グリッドが行を足すのはこのときと入力行(`newRow`。入力行で編集を始めたときに 1 回呼ぶ)
   * と右クリックの標準の項目「上に / 下に行を挿入」(足す行の数だけ呼ぶ。
   * 無ければその項目を出さない。1.18.0 から)だけで、無ければはみ出した分は捨てる。
   * ボタンなどで行を足すときは、利用側が `rows` に行を足す(グリッドは `createRow` を呼ばない。
   * serverSide では使わない)。
   */
  createRow?: (() => T) | undefined;
  /**
   * 貼り付けが右端の列よりはみ出したとき、足りない列を作る列ファクトリ(`onColumnsChange`
   * と一緒に使う)。
   */
  createOverflowColumn?: ((columnIndex: number) => GridColumn<T, F>) | undefined;
  // 追加(1.1.0 / AP-09): 貼り付けで書かなかったセルの通知です(1 回の貼り付けで 1 回。書かなかったセルが無ければ呼ばない)。
  /**
   * 貼り付けで書かなかったセルの通知(1.1.0 から)。1 回の貼り付けで 1 回、
   * 書かなかったセルがあるときだけ呼ぶ(書いたセルは書く)。`params.cells` の各セルは `row` /
   * `rowKey` / `rowIndex`(ビュー行)/ `columnKey` / `colIndex` / `text`(貼り付けた文字)/
   * `reason`(`'readOnly'` = 編集できないセル(列の `editable` / `canEditCell`)、`'invalid'` =
   * `validationMode: 'reject'` の列で検査に通らない値)/ `value`(`'invalid'` のときパーサが読んだ値)
   * / `message`(`'invalid'` のときの検査のメッセージ)。`validationMode: 'mark'`(既定)
   * の列は書いて印を付けるので入らない。表の外(`createRow` / `createOverflowColumn`
   * が無くて足せない行 / 列)・ラベル行・グループ行と、編集できないセルへ貼った空の文字(1.3.0 から)
   * は数えない。詳細は「貼り付けで読めない値」節。
   */
  onPasteSkipped?: ((params: GridPasteSkippedParams<T>) => void) | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 A-08): 範囲を選んで貼ったとき、コピーが範囲を割り切れれば範囲いっぱいに
  //   繰り返すか(既定 true = Excel と同じ)。false で 1.1 までと同じ(範囲の左上から 1 回だけ)。
  /**
   * セルの範囲を選んで貼り付けたとき、コピーした文字が範囲を割り切れれば(1 セルのコピー、
   * 範囲の行数と列数がコピーの倍数)範囲いっぱいに繰り返して書く(Excel / Google
   * スプレッドシートと同じ。1.2.0 から)。数えるのはデータ行(ラベル行・グループ行は飛ばす)
   * と合成列でない列。列 / 行の選択と、割り切れないとき・アクティブセルが範囲の外のときは 1
   * 回だけ貼る。書き込みの規則(編集できないセル・`'reject'` の列は飛ばす)と元に戻す 1
   * 回は貼り付けと同じ。serverSide で範囲にまだ読み込んでいない行があるときは 1
   * 回だけ貼る(読み込んだ行にだけ書くと、全選択して貼っても大半の行が書かれないため)。`false`
   * で 1.1 までと同じく範囲の左上から 1 回だけ貼る。
   *
   * @defaultValue `true`
   */
  pasteFillsSelection?: boolean | undefined;
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ + クリック・ドラッグで範囲を足せる(機能 multiRangeSelection)。
  /**
   * **複数の範囲**(1.19.0 から)。`Ctrl`(Mac は `⌘`)
   * を押しながらセル・行番号・列見出しをクリック・ドラッグすると、
   * 今の範囲を残したまま範囲を足す(Mac の `Ctrl+クリック` は今までどおり右クリック)。`Delete`・1
   * つのセルの貼り付け・`Ctrl+Enter`・選択範囲の集計・下部バーの数・検索の「選んだ範囲だけ」
   * はすべての範囲、フィルハンドルと `Ctrl+D` は最後の範囲に効く。
   * コピーは範囲の行か列がそろうときだけ(ほかはセルの近くに案内)。
   * 普通のクリック・矢印キー・`Ctrl+A`・並べ替え・絞り込みなどで最後の範囲だけに戻る。範囲は 100
   * まで。ハンドルの `getSelectionRanges()` / `selectRanges()`。`/lite` では機能セットに
   * `multiRangeSelectionFeature` が要る。
   *
   * @defaultValue `false`
   */
  multiRangeSelection?: boolean | undefined;
  // 追加(1.12.0 / 書式つきコピー): コピーと切り取りで書く形('rich' = TSV と一緒に text/html の表も。機能 richCopy)。
  /**
   * コピー(`Ctrl/Cmd+C`)と切り取り(`Ctrl/Cmd+X`)でクリップボードへ書く形(1.12.0 から)。`'text'`
   * は今までどおりの TSV だけ。`'rich'` は TSV と一緒に罫線・寄せ・色の付いた表(text/html)も書き、
   * Excel・Google スプレッドシート・Word・メールに貼ると表の形になる(このグリッドへの貼り付けは TSV
   * を読む)。20,000 セルを超える範囲は TSV だけ。中身は「書式つきのコピー(`copyFormat` /
   * `copyHeaders`)」節。
   *
   * @defaultValue `'text'`
   */
  copyFormat?: 'text' | 'rich' | undefined;
  // 追加(1.12.0 / copyHeaders): コピーの先頭に列の名前の行(列のグループの段も)。本体の機能('text' でも効く)。
  /**
   * コピーの先頭に列の名前の行(列のグループ(`columnGroups`)の段も)を入れる(1.12.0 から。
   * `copyFormat` が `'text'` でも効く)。切り取りと 1 セルだけのコピーには入れない。
   * このグリッドでコピーした見出しつきの文字をそのままこのグリッドへ貼ったときは見出しの行を飛ばす。
   *
   * @defaultValue `false`
   */
  copyHeaders?: boolean | undefined;
  // 追加(1.10.0 / Excel のキー): Excel のキー 7 つ。何も書かないときは切り取り(Ctrl / ⌘ + X)だけが効きます。
  /**
   * Excel と同じキーの操作(1.10.0 から)。何も渡さないときは `Ctrl` / `⌘+X`
   * の切り取りだけが効く(今までは何も起きなかったキー)。`true` で 7 つ(切り取り・`Ctrl+D`
   * 下へコピー・`Ctrl+R` 右へコピー・エディタの `Ctrl+Enter` 一括入力・`Ctrl+;`
   * 今日の日付・`Shift+Space` 行を選ぶ・`Ctrl+Space` 列を選ぶ)すべて、`false` で切り取りも止める。
   * オブジェクトは書かなかったキーが効き、`false` を書いたキーだけ外す(`{ fillDown: false }`)。
   * 中身は「Excel のキー(`excelShortcuts`)」節。
   *
   * @defaultValue `undefined`(切り取りだけ)
   */
  excelShortcuts?: boolean | GridExcelShortcutsOptions | undefined;
  // 追加(1.10.0 / 入力行): 表の最後に空の入力行を出し、そこに打つと行が増えます(clientSide + onRowsChange + createRow +
  //   rowKeyGetter のときだけ)。
  /**
   * **入力行**(1.10.0 から)。表の最後に空の入力行(行番号は「＊」)を出し、そこに打つと行が増える。
   * 入力行で編集を始めたときに `createRow` を 1 回呼んで行を作り、値を書くと下書き(行番号は「✎」)
   * になって、`Enter`・最後の列の
   * `Tab`・アクティブセルが入力行を出る・フォーカスがグリッドの外へ出る のどれかで `rows`
   * の末尾へ足す(`onRowsChange` 1 回・元に戻す 1 回)。編集していない入力行の `Escape`
   * は下書きを捨てる。clientSide(`rows` + `onRowsChange`)で `createRow` と `rowKeyGetter` があり
   * `readOnly` でないときだけ出る(足りないとき・serverSide・行のグループ化(`rowGroup`)では出さず、
   * 開発時に警告)。入力行は件数・集計・コピー・検索・エクスポート・範囲の選択に入らない。
   * `{ placeholder }` で空の入力行の文字を変える(文字は最初の編集できる列だけ、関数は列ごと、`''`
   * で出さない。既定は `localeText.newRowPlaceholder`)。`{ onDraftChange }`
   * で下書きの変化を受け取る(下書きの行か `null`)。詳細は「入力行(`newRow`)」節。
   *
   * @defaultValue `false`
   */
  newRow?: boolean | GridNewRowOptions<T, F> | undefined;
  // 変更(THEME-2): 未指定時の既定は density プリセットから解決します(standard: 36 /
  //   compact: 28 / comfortable: 44)。明示指定はプリセットより常に優先されます。
  /**
   * uniform 行の行高(px)。未指定時は density プリセット(compact: `28` / comfortable: `44`)
   * から解決。明示指定が常に優先。
   *
   * @defaultValue density 依存(standard: `36`)
   */
  rowHeight?: number | undefined;
  // 追加(C1): auto-height 行モードを有効化します。autoHeight:true の列が行高を駆動し、
  //   行ごとに内容量で高さが変わります。論理全高が行数 gate を超える場合は uniform 行高へ
  //   フォールバックします(供給側の配線は C1-3)。
  /**
   * auto-height 行(可変行高)を有効化する**大本のスイッチ**。これに加えて**少なくとも1列に
   * `column.autoHeight: true`** が必要(その列が折り返して行高を駆動)。両方 true かつ**行数 ≤ 50,
   * 000**のとき有効(超過時は uniform `rowHeight` へフォールバック)。詳細は「auto-height 行」節。
   *
   * @defaultValue `false`
   */
  autoHeight?: boolean | undefined;
  // 追加(段階 2 DU-32): auto-height で背の高くなった行での縦の揃え(列の verticalAlign が優先)。
  /**
   * auto-height で伸びた行(基準の `rowHeight` より高い行)での、セルの中身の縦の揃え。書かなければ
   * `autoHeight` の列は上(折り返した文章の 1 行目)、ほかの列は真ん中。`'top'` で全部の列を上に、
   * `'center'` で全部の列を真ん中にそろえる(列ごとの指定は `GridColumn.verticalAlign` が優先)。1
   * 行の行と、auto-height を使わないグリッドではどれも真ん中。詳細は「auto-height 行」節。
   */
  verticalAlign?: GridVerticalAlign | undefined;
  // 追加(C1): auto-height の未測定行に使う 1 行の推定高さ(px)。未指定時は rowHeight。
  /**
   * 未測定行の推定行高(px)。
   *
   * @defaultValue `rowHeight`
   */
  estimateRowHeight?: number | undefined;
  // 変更(THEME-2): 未指定時の既定は density プリセットから解決します(standard: 40 /
  //   compact: 32 / comfortable: 48)。明示指定はプリセットより常に優先されます。
  /**
   * ヘッダー行の高さ(px)。未指定時は density プリセット(compact: `32` / comfortable: `48`)
   * から解決。明示指定が常に優先。
   *
   * @defaultValue density 依存(standard: `40`)
   */
  headerHeight?: number | undefined;
  // 追加(THEME-2): グリッド全体の密度プリセットです(既定 'standard' = 従来と同値)。
  //   rowHeight / headerHeight の既定値(上記)と、寸法トークン(セル横 padding / バー padding /
  //   アイコンボタン寸法 / セル文字の相対拡縮)を root 修飾子(ssg-root--density-*)経由で
  //   一括切替します。個別の微調整はトークン(--ssg-cell-pad-x 等)の上書きで可能です。
  //   popover / menu 等のポータルは対象外です。
  /**
   * 密度プリセット。rowHeight / headerHeight の既定値と寸法トークン(セル横 padding / バー padding /
   * アイコンボタン寸法 / セル文字の相対拡縮)を一括切替。`'standard'` は従来と同値。
   * 個別調整はトークン(`--ssg-cell-pad-x` 等)の上書きで可能。popover / menu 等のポータルは対象外。
   *
   * @defaultValue `'standard'`
   */
  density?: GridDensity | undefined;
  // 追加(TH-DK-2): カラーテーマです(既定 'light' = 従来と同値)。'dark' でダークプリセット
  //   (.ssg-theme-dark のトークン一括上書き)を、グリッド本体・全ポータル(popover / menu /
  //   panel)・ドラッグゴースト・ツールチップへ適用します。'auto' は prefers-color-scheme へ
  //   追従します。個別の色調整はトークン(--ssg-* )の上書きで可能です。
  /**
   * カラーテーマ。`'dark'` でダークプリセット(`.ssg-theme-dark` のトークン一括上書き。Mantine dark
   * 系パレット)をグリッド本体・全ポータル(popover / menu / panel)
   * ・ドラッグゴースト・ツールチップへ適用。`'auto'` は `prefers-color-scheme` へ追従。`'class'`
   * は祖先の `class="dark"` か `data-theme="dark"` を CSS で見てダークにする(Tailwind / next-themes
   * / shadcn/ui / HeroUI のようなクラスによるダーク向け。サーバーの描画から正しい色になる。
   * ポップアップ類は表の外(既定は `document.body` の直下。`popupContainer`)に出るので、`dark`
   * のクラス / 属性は `<html>` か `<body>` に付ける)。Mantine
   * のようにほかの方法でダークを決めるものは、利用側の解決値を `'light' | 'dark'` で渡す。
   * 個別の色調整はトークン(`--ssg-*`)の上書きで可能。
   *
   * @defaultValue `'light'`
   */
  theme?: GridTheme | undefined;
  // 追加(motion-0): モーションの有効化です(既定 'auto')。'off'(または 'auto' + prefers-reduced-motion)では
  //   root と全ポータル root・ドラッグゴースト・ツールチップへ .ssg-motion-off が付き、継続時間トークン
  //   (--ssg-motion-fast / base / slow)が 0 になります(styles.css)。各効果はトークンだけを参照します。
  /**
   * モーション(アニメーション / トランジション)の有効化。`'auto'` は OS /
   * ブラウザの「視差効果を減らす」(`prefers-reduced-motion: reduce`)が有効なら `'off'`、それ以外は
   * `'on'` として扱う。`'off'` では root と全ポータル(popover / menu / panel)
   * ・ドラッグゴースト・ツールチップへ `.ssg-motion-off` が付き、
   * 継続時間トークン(`--ssg-motion-fast` / `--ssg-motion-base` / `--ssg-motion-slow`)が 0
   * になって動きが止まる(表示結果は同じ)。`'on'` は OS 設定に関わらず動かす。
   * 速さの調整はトークンの上書き。詳細は「モーション」節。
   *
   * @defaultValue `'auto'`
   */
  motion?: GridMotion | undefined;
  // 追加(1.1.0 / AP-07): ポップアップを描く場所です(既定 'auto' = グリッドを囲むダイアログの中、無ければ body)。
  /**
   * ポップアップ(列メニュー / 列フィルター / 右クリックメニュー / メモの画面 / select の候補 /
   * ツールパネル / フィルハンドルのメニュー / ツールチップ / ドラッグのゴースト)を描く場所(1.1.0
   * から)。`'auto'` はグリッドを囲むダイアログ(`<dialog>` / `popover` / `aria-modal="true"` /
   * `role="dialog"` / `role="alertdialog"`)の中、無ければ、Shadow root の中のグリッドはその Shadow
   * root の直下でグリッドを包む要素の中(1.3.0 から)、それ以外は `document.body`。`'body'` はいつも
   * `document.body`(1.0 までと同じ)。要素ならその中、
   * 関数はグリッドの要素を受け取って描く場所を返す(`null` / `undefined` なら `document.body`。
   * ポップアップを開いている間の描画ごとに呼ぶ。閉じている間は呼ばない)。
   * 詳細は「ダイアログの中のグリッド」節。
   *
   * @defaultValue `'auto'`
   */
  popupContainer?: GridPopupContainer | undefined;
  // 追加(motion-3 / M-4・M-5): 行の並び替え(ソート / フィルター / グループ開閉 / データ差し替え)で、描画中の行を
  //   新しい位置へ滑らせ、スクロールなしで現れた行をフェードインさせます(既定 true)。auto-height / serverSide では
  //   自動で無効(行高の実測 / ブロック到着と干渉するため)。motion の実効値が 'off' なら動きません。
  /**
   * 行の並び替えアニメ。ソート / フィルター / グループ開閉 / `rows` の差し替えで、
   * 描画中の行が新しい位置へ滑り(`--ssg-motion-base`)、
   * スクロールなしで現れた行は上から順にフェードインする。
   * スクロール中の仮想化による出入りは対象外。auto-height 行と serverSide(SSRM)では自動で無効。
   * `motion` の実効値が `'off'` なら動かない。詳細は「モーション」節。
   *
   * @defaultValue `true`
   */
  animateRows?: boolean | undefined;
  // 追加(motion-4 / M-3): Ctrl/Cmd+C したあと、コピー元の範囲に Excel と同じ「動く点線」を残します(既定 true)。
  //   Esc / 編集開始で消え、ソート / フィルター / グループ開閉 / 行数 / 列の変化で描画しなくなります。
  /**
   * `Ctrl/Cmd+C` のあと、コピー元の範囲に Excel と同じ「動く点線」
   * を残す(`.ssg-copy-range-overlay`。`motion` が `'off'` なら静的な点線)。`Esc` と編集開始で消え、
   * ソート / フィルター / グループ開閉 / 行数 / 列の変化で描画しなくなる(貼り付けでは残る)。`false`
   * で点線を出さない(コピー自体は従来どおり)。切り取り(`Ctrl/Cmd+X`)の点線は `false`
   * でも出す(切り取ったことが見えるように。1.10.0 から)。
   *
   * @defaultValue `true`
   */
  showCopyRange?: boolean | undefined;
  // 追加(motion-5 / M-6): ホバーの強調範囲。'row'(既定 = 従来)はポインタの行だけ。'cross' はその行に加えて
  //   ポインタの列(列ヘッダー・同じ列の他セルの薄い帯)と行番号も染め、交点が分かるクロスヘア表示。
  /**
   * ホバーの強調範囲。`'row'` はポインタの行だけ(従来)。`'cross'` はその行に加えて、
   * ポインタの列(列ヘッダー + 同じ列の他セルに薄い帯 `.ssg-col-hover-overlay`)
   * と行番号も染めるクロスヘア表示。色はトークン `--ssg-col-hover-bg`(帯)/
   * `--ssg-select-bg`(ヘッダー・行番号)。横に長い表で「この値はどの列か」
   * を視線移動なしで答えるため。
   *
   * @defaultValue `'row'`
   */
  hoverHighlight?: 'row' | 'cross' | undefined;
  // 追加(motion-6 / M-2): rows が変わったとき、値が変わったセルを一瞬アクセント色で光らせ、数値は旧値から新値へ
  //   カウントアップする(既定 false)。clientSide 専用。描画中のセルだけが対象で、変更が多いとき(2,000 セル超 / 構造変化)
  //   は何もしない。
  /**
   * `rows` が変わったとき、値が変わったセルを一瞬アクセント色で光らせ(`.ssg-body-cell--changed`、
   * `--ssg-motion-slow`)、数値の既定セルは旧値から新値へカウントアップする(`--ssg-motion-base`。
   * 表示は `valueFormatter` で整形)。セル編集 / 貼り付け / クリア / undo・redo / 外部からの `rows`
   * 差し替えのすべてが対象。clientSide 専用(SSRM では無効)。描画中のセルだけが対象で、
   * 変わったセルが 200 を超えるとフラッシュのみ、2,000 を超える・行の挿入 / 削除 /
   * 並べ替えを伴う・参照の変わった行が 5,000 を超える(データの読み直し)ときは何もしない。1
   * 秒に何度も `rows` を差し替える画面では主スレッドの負荷が大きい(250ms
   * ごとに多くのセルが変わる表で付けないときの約 2 倍)ので、付けないことを勧める。
   *
   * @defaultValue `false`
   */
  highlightChanges?: boolean | undefined;
  // 追加(motion-7 / M-9): serverSide の書き戻し(dataSource.updateRows)で、確定したセルに保存状態の印を出す(既定 true)。
  //   保存中: 斜線 + 小さなスピナー / 成功: ✓ バッジ(1.3 秒)/ 失敗: 揺れ + 赤いフラッシュ + ✕ バッジ + セル下のチップ。
  //   既存の保存失敗バーとは独立(両方出る)。
  /**
   * serverSide の書き戻し(`dataSource.updateRows`)で、確定したセルに保存状態の印を出す。
   * 保存中は斜線 + 小さなスピナー(`[data-ssg-save="pending"]`)、成功は ✓ バッジを 1.3 秒(`"ok"`)、
   * 失敗は揺れ + 赤いフラッシュ + ✕ バッジ(`"failed"`)とセル下のチップ(文言は `localeText` の
   * `saveFailedCell`。既定「保存に失敗しました。値を戻しました」。4 秒 / スクロールで消える)。
   * 既存の保存失敗バー(`onServerSideWriteError`)とは独立に出る。
   * 描画中のセルだけが対象(保存中の印は、スクロールで外れて戻ったセルにも付き直す)。clientSide
   * では何も出ない。
   *
   * @defaultValue `true`
   */
  showSaveStatus?: boolean | undefined;
  // 追加(motion-8 / M-11): 行ドラッグ並べ替えの表示方式。'ghost'(既定 = 従来: ゴースト + ガイド線、ドロップ後に
  //   スライド)/ 'live'(掴んだ行がポインタに追従し、通る先の行がその場で上下へ退避。ドロップ先が「隙間」として見える)。
  /**
   * 行ドラッグ並べ替え(`enableRowDrag`)の表示方式。`'ghost'` は従来(ゴースト + ガイド線、
   * ドロップ後に新しい位置へスライド)。`'live'` は掴んだ行がポインタに追従し、
   * 通る先の行がその場で上下へ退避する(ドロップ先が「隙間」として見える。
   * 枠外で離しても直前の位置へ確定、`Esc` で元へ戻る。
   * ウィンドウからフォーカスが外れたときも元へ戻る)。`motion` が `'off'` のときは `'ghost'`
   * と同じ。
   *
   * @defaultValue `'ghost'`
   */
  rowDragMotion?: 'ghost' | 'live' | undefined;
  // 追加(motion-9 / M-12): 列ヘッダーのドラッグ並べ替えの表示方式。'ghost'(既定 = 従来: ゴースト + 縦線、ドロップ後に
  //   スライド)/ 'live'(同じペイン内では掴んだ列がポインタに追従し、通る先の列がその場で左右へ退避。別ペインへ移すときは従来表示)。
  /**
   * 列ヘッダーのドラッグ並べ替え(`onColumnsChange` 指定時)の表示方式。`'ghost'` は従来(ゴースト +
   * 縦線、ドロップ後に新しい位置へスライド)。`'live'` は同じペイン内では掴んだ列(ヘッダー +
   * 描画中のセル)がポインタに追従し、通る先の列がその場で左右へ退避する(ドロップ先が「隙間」
   * として見える。枠外で離しても直前の位置へ確定、`Esc` で元へ戻る。
   * ウィンドウからフォーカスが外れたときも元へ戻る)。固定列のペインをまたいで移す(固定の変更)
   * ときは、掴んだ列の複製(浮かぶ列)がポインタに付いてきて元のペインは列が抜けた分だけ詰まり、
   * 移動先は縦線で示す(浮かぶ列の見出しに、固定ペインへはピン / 中央へは移動の矢印のアイコン。
   * 浮かぶ列は表の枠の内側に収まり、離すと新しい位置へ滑り込む)。`motion` が `'off'` のときは
   * `'ghost'` と同じ。
   *
   * @defaultValue `'ghost'`
   */
  columnDragMotion?: 'ghost' | 'live' | undefined;
  // 追加(F-2): セル内検索(既定 無効)。true でグリッド右上の検索バー + Ctrl/Cmd+F。表示文字列(valueFormatter 後)への
  //   部分一致で、ヒットをすべて強調しつつ Enter で順送り(アクティブセルとスクロールが追従)。行は消さない(フィルターとは別)。
  /**
   * **セル内検索**。`true` でグリッド右上の検索バー(`.ssg-find-bar`)と
   * `Ctrl/Cmd+F`(グリッドにフォーカスがあるときだけ横取り)が有効になる。表示文字列(`valueFormatter`
   * 適用後)への部分一致で、ヒットをすべて `<mark class="ssg-find-mark">` で強調し、`Enter` / `↓`
   * で次、`Shift+Enter` / `↑` で前へ(アクティブセルとスクロールが追従)、`Esc` で閉じる。
   * 行は消さない(絞り込みのフィルターとは別)。`FindOptions` =
   * `{ shortcut?: boolean(既定 true。false でブラウザ標準の検索に譲る), caseSensitive?: boolean(既定 false), replace?: boolean(既定 false。true で置換の段と `Ctrl+H`。1.12.0 から。「検索と置換」節) }`。
   * 走査は時間分割(1 チャンク 10ms)で入力を止めない。SSRM はロード済み範囲だけが対象。ヒットは 10,
   * 000 件で打ち切り(件数に `+`)。詳細は「セル内検索」節。
   *
   * @defaultValue `false`
   */
  find?: boolean | FindOptions | undefined;
  // 追加(F-2): 検索状態(クエリ / ヒット数 / カレント / 開閉)が変わったときの通知。
  /**
   * セル内検索の状態(`{ query, matchCount, currentIndex, open, truncated }`)が変わったときの通知。
   * `currentIndex` は 0 始まり(ヒットなしは `null`)。ヒットは 10,000 件で打ち切り、打ち切ったときは
   * `truncated` が `true`(`matchCount` は 10000。組み込みのバーは「10000+」と出す。1.2.0 から)。
   * ツールバーに「3 / 12」を出す等に使う。
   */
  onFindChange?: ((params: FindChangeParams) => void) | undefined;
  /**
   * 行番号列の幅(px)。行番号列は左固定列が無くても左に固定され、横にスクロールしても流れない(Excel
   * の行見出しと同じ。0.63.0 から)。
   *
   * @defaultValue `56`
   */
  rowHeaderWidth?: number | undefined;
  // 追加: グリッドの明示高さです。値の種類で「何の高さか」が変わります(変更: fill-height)。
  //   - '%' を含む文字列('100%' / '50%' / 'calc(100% - 40px)' 等): トップバー / フィルターチップバー /
  //     ボトムバーを含むグリッド全体(.ssg-root)の高さ。'100%' で親要素いっぱいに収まり、バーを除いた
  //     残りがスクロール領域になります。親要素が確定高さを持つ前提です(高さ auto の親だと全行分まで
  //     伸び、仮想化が効きません)。ルートに .ssg-root--fill-height が付きます。
  //   - number(px)/ '%' を含まない文字列('400px' / '50vh' / 'calc(100vh - 120px)' 等): スクロール
  //     領域(.ssg-scroll-container)の高さ。グリッド全体はバーの分だけ高くなります(従来どおり)。
  //   - 未指定: スクロール領域は内容の高さで、上限 maxHeight(未指定なら 480px)でクリップされます。
  /**
   * グリッドの明示高さ。**値の種類で何の高さかが変わる**。① `%` を含む文字列(`'100%'` / `'50%'` /
   * `'calc(100% - 40px)'`):
   * トップバー・フィルターチップバー・ボトムバーを含む**グリッド全体**の高さ。`'100%'`
   * でグリッドが親要素に収まり、バーを除いた残りがスクロール領域になる(ルートに
   * `ssg-root--fill-height` が付く)。親要素が確定高さを持つ前提で、親が高さ `auto`
   * だと全行分まで伸びて仮想化が効かない。② `number`(px)/ `%` を含まない文字列(`'400px'` / `'50vh'`
   * / `'calc(100vh - 120px)'`): **スクロール領域だけ**の高さ(グリッド全体はバーの分だけ高くなる)。③
   * 未指定: スクロール領域は内容の高さで `maxHeight` によりクリップ。ルートへの
   * `style={{ height }}` だけではスクロール領域は決まらないため、高さはこの prop で指定する。
   */
  height?: number | string | undefined;
  // 追加: スクロール領域(.ssg-scroll-container)の高さ上限です。height の種類に関わらず常にスクロール
  //   領域に効きます(バーは含みません)。height・maxHeight が共に未指定のときのみ既定 480px です。
  //   - number height と併用: スクロール領域 = min(height, maxHeight)。
  //   - '%' height と併用: スクロール領域 = min(maxHeight, 親の高さ − バー)。親が大きければグリッド全体は
  //     バー + maxHeight に縮みます。
  /**
   * **スクロール領域**の高さ上限(バーは含まない。`height` の種類に関わらず同じ)。
   * `height`・`maxHeight` が**共に未指定のときのみ**既定の 480px が効く（従来挙動）。数値の
   * `height` と併用するとスクロール領域 = `min(height, maxHeight)`、`%` の `height` と併用すると
   * `min(maxHeight, 親の高さ − バー)`(親が大きければグリッド全体はバー + `maxHeight` に縮む)。
   *
   * @defaultValue `—`（既定 480px）
   */
  maxHeight?: number | string | undefined;
  /**
   * グリッド全体の編集を無効化。編集中に `true` へ切り替わった場合、
   * その編集は確定時に書き込まれず終了する(`canEditCell` も確定時に再評価)。`renderCell` の
   * `ctx.setValue` は対象外で、`readOnly` 中も書き込める(`ctx.readOnly` を見て利用側で無効化する)。
   * 行ドラッグによる並べ替え(`enableRowDrag`)も対象外(セル値の編集ではないため)で、止める場合は
   * `enableRowDrag={!readOnly}` を渡す。
   *
   * @defaultValue `false`
   */
  readOnly?: boolean | undefined;
  // 追加(THEME-3): readonly セルの組み込み淡色表示(背景 + 文字色)の opt-in です。
  //   既定 false = readonly でも色変化なし。false でもセマンティッククラス
  //   (.ssg-body-cell--readonly)は常時付与されるため、利用側 CSS のフックとして使えます。
  /**
   * readonly セルの組み込み淡色表示(背景 + 文字色)を有効化。`false` でもセマンティッククラス
   * `.ssg-body-cell--readonly` は常時付与され、利用側 CSS のフックに使える。
   *
   * @defaultValue `false`
   */
  dimReadOnlyCells?: boolean | undefined;
  // 変更(audit RD-4): rowIndex はどの経路(表示 / 編集開始 / 確定 / 貼り付け / Delete / IME 入力)でも
  //   ビュー行 index に統一し、元 rows の index と rowKey を第 5 引数 ctx で渡します(CellStyleContext と同基準)。
  /**
   * セル単位の編集可否ゲート。`rowIndex` は**ビュー行 index**(フィルター / ソート後の表示位置)で、
   * 表示(読み取り専用の見た目)・編集開始・確定・貼り付け・Delete クリア・IME
   * 入力のどの経路でも同じ値が渡る。`ctx`(`CanEditCellContext`)は `{ sourceRowIndex, rowKey }` = 元
   * `rows` の index と行キー(`cellClassName` の ctx と同基準。serverSide では `sourceRowIndex` は
   * view index と同値)。ソート / フィルターで動かない判定は `row` か `ctx.rowKey` で行う。
   * 貼り付けで末尾に追加される行は、追加後の位置と元 `rows` の index で呼ばれる。※ v0.48 以前は
   * clientSide の貼り付けと Delete クリアだけ元 `rows` の index が渡っていた。
   */
  canEditCell?: ((
    rowIndex: number,
    colIndex: number,
    row: T,
    column: GridColumn<T, F>,
    ctx: CanEditCellContext,
  ) => boolean) | undefined;
  // 追加(undo/redo): グリッド編集(セル編集 / ペースト / renderCell の setValue)の取り消し/やり直し
  //   です(既定 true)。Ctrl/Cmd+Z = undo、Ctrl/Cmd+Shift+Z / Ctrl/Cmd+Y = redo。ハンドルの
  //   undo() / redo() でも操作できます。clientSide(rows + onRowsChange)専用で、serverSide
  //   (dataSource)/ readOnly / onRowsChange 未指定のときは無効です。履歴は「変更前 rows 配列」の
  //   参照スナップショットです(rows.map 由来の新配列は未変更行を構造共有するため、メモリ負荷は
  //   配列 1 本分)。rows が grid 起点以外(親の直接 setState 等)で差し替わると、履歴は現データと
  //   不整合になるため自動破棄されます。onRowsChange で受け取った配列は参照そのまま rows へ戻すのが
  //   前提です(map 等で作り直して渡すと毎回「外部変更」と見なされ履歴が消えます)。
  //   エディタで編集中の文字入力の取り消しは対象外です(input のネイティブ undo に委譲)。
  /**
   * グリッド編集(セル編集 / ペースト / `renderCell` の `setValue`)の取り消し/やり直し。`Ctrl/Cmd+Z`
   * = undo、`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` = redo(ハンドルの `undo()` / `redo()` でも可)。
   * clientSide(`rows` + `onRowsChange`)専用で、serverSide(`dataSource`)/ `readOnly` /
   * `onRowsChange` 未指定時は無効。履歴は「変更前 rows 配列」
   * の参照スナップショット(未変更行は構造共有されるため低コスト)。**`onRowsChange`
   * で受け取った配列は参照そのまま `rows` へ戻すのが前提**(map 等で作り直すと毎回「外部変更」
   * と見なされ履歴が消える)。rows が grid 起点以外(親の直接 setState 等)
   * で差し替わると履歴は自動破棄。エディタ内の文字入力の取り消しは input のネイティブ undo
   * に委譲(グリッドの undo は**確定済みの編集**が対象)。
   *
   * @defaultValue `true`
   */
  enableUndoRedo?: boolean | undefined;
  // 追加(clear opt-out): Delete / Backspace キーによる選択セルの値クリアの有効化です
  //   (既定 true = 現行どおり)。false でキーは何もしません(素通し。誤爆防止や
  //   旧バージョン互換の挙動に戻したい消費側向けの opt-out)。ペースト・エディタでの
  //   上書き・undo/redo には影響しません。
  /**
   * `Delete` / `Backspace` キーによる選択セル(なければアクティブセル)の値クリア。`false`
   * でキーは何もしない(素通し)。ペースト・エディタでの上書き・undo/redo
   * には影響しない(クリアのキーボード操作だけの opt-out)。
   *
   * @defaultValue `true`
   */
  enableClearOnDelete?: boolean | undefined;
  // 追加(enter-move ②): 組み込みエディタ(text / number / select / date)の Enter 確定後に
  //   アクティブセルをどこへ移すかです(既定 'down' = 下へ)。'none' で移動せずその場に
  //   留まります。Tab / Shift+Tab(右 / 左)と Escape には影響しません。custom エディタは
  //   consumer が ctx.commit(value, direction) で方向を渡すため本 prop の対象外です。
  /**
   * 組み込みエディタ(text / number / select / date)の `Enter`
   * 確定後にアクティブセルをどこへ移すか(`'down'` | `'up'` | `'right'` | `'left'` | `'none'`。Excel
   * の「Enter キーを押したら、セルを移動する(方向)」相当)。`'none'` は移動せずその場に留まる。
   * `labelRow` 有効時、上下の移動はラベル行に止まらず同じ向きの次のデータ行へ読み飛ばす(↑ / ↓
   * キーと同じ。先がラベル行だけなら確定した行に留まる)。`Tab` / `Shift+Tab`(右 / 左)と `Escape`
   * には影響しない。custom エディタはキーバインドが consumer
   * 責務のため対象外(`ctx.commit(value, direction)` の direction で指定)。
   *
   * @defaultValue `'down'`
   */
  editorEnterMove?: EditorEnterMove | undefined;
  // 追加(G-2): IME オンのままの直接入力(Excel / SPREAD と同じ)。true で、編集していないあいだグリッドのフォーカスを
  //   アクティブセル上の透明な入力受け(input)に置き、IME の変換をそこで始めます。text エディタの編集可能セルでは
  //   変換中の文字をセルの上に表示し、変換を確定すると確定した文字列を初期値に編集を始めます(もう一度 Enter で
  //   セルを確定して移動)。既定 false(opt-in)の理由: 有効中はグリッドにフォーカスがあるあいだ
  //   document.activeElement が input になり、入力欄では反応しないアプリのショートカットが効かなくなるため。
  //   変更(全角数値): number エディタの列も対象(確定した全角の数字を半角に直して編集開始。logic/imeInput)。
  /**
   * **IME オンのままの直接入力**(Excel / SPREAD と同じ)。`true` で、
   * 編集していないあいだグリッドのフォーカスをアクティブセル上の透明な入力欄(入力受け)に置き、IME
   * の変換をそこで始める。text エディタ(`editor` 未指定 / `type: 'text'`)
   * の編集可能セルでは変換中の文字をセルの上に表示し、
   * 変換を確定すると確定した文字列を初期値に編集を始める(もう一度 `Enter` でセルを確定して移動)。
   * number エディタの列では確定した全角の数字・符号・小数点・3
   * 桁区切りを半角に直して編集を始め(「１２．５」→ `12.5`)、数値として読めない変換は捨てる(「ー」
   * 「。」だけの変換は `-` / `.` の打ち始めとして編集を始める)。custom エディタの列は、
   * エディタの定義に `imeDirectInput: true` を付けたときだけ確定した文字を `ctx.initialText`
   * に入れて編集を始める(1.2.0 から)。検索できる select エディタ(`search` など)
   * の列は確定した文字で絞った一覧から開く(1.7.0 から)。time / datetime / カレンダーの
   * date(`picker: 'calendar'`)の列は確定した文字を打ち始めとして開き(「午後3時」→ `15:00`)、
   * 複数選択の列は検索のある列なら確定した文字で絞った一覧から、
   * 検索の無い列ならその文字で探した候補へハイライトして開く(どれも 1.11.0 から)。それ以外の列(1
   * つ選ぶ検索の無い select / ブラウザの日付の入力欄の date / checkbox / 付けていない custom)
   * と読み取り専用セルでは変換を捨てる(従来どおり何も入らない)。キー操作 / コピー・貼り付け / `Tab`
   * は従来どおり。既定 OFF の理由: 有効中はグリッドにフォーカスがあるあいだ
   * `document.activeElement` が入力欄になり、入力欄では反応しないアプリのショートカット(例: Mantine
   * の `useHotkeys` の既定)が効かなくなるため。詳細は「IME オンのままの直接入力」節。
   *
   * @defaultValue `false`
   */
  imeDirectInput?: boolean | undefined;
  // 追加(undo/redo): 保持する undo ステップ数の上限です(既定 100)。超過分は古い順に破棄します。
  /**
   * 保持する undo ステップ数の上限。超過分は古い順に破棄。
   *
   * @defaultValue `100`
   */
  undoHistoryLimit?: number | undefined;
  // 追加(undo/redo 通知): undo / redo 可能状態が変化したときに呼ばれます(ツールバーの
  //   undo/redo ボタンの disabled 表示など、リアクティブな UI 用。命令的な canUndo()/canRedo()
  //   のポーリングを不要にします)。発火規約:
  //   - 初回マウントでは発火しません({canUndo:false, canRedo:false} が基準)。
  //   - 値が実際に変化したときだけ発火します(同値では再発火しない)。
  //   - 毎レンダーで新しいインライン関数を渡しても問題ありません。
  /**
   * undo / redo 可能状態が**変化したとき**に呼ばれる(ツールバーの undo/redo ボタンの disabled
   * 表示などリアクティブな UI 用)。初回マウントでは発火せず、同値では再発火しない。
   * 毎レンダーのインライン関数でも問題ない。引数の型 `UndoRedoState`(`{ canUndo, canRedo }`)
   * はパッケージから import できる。
   */
  onUndoRedoStateChange?: ((state: UndoRedoState) => void) | undefined;
  // 追加(1.8.0 / 変更の追跡): グリッドの上で変えたセルに印を付け、変えた行と元の値を取り出せるようにします。
  /**
   * **変更の追跡**(1.8.0 から)。グリッドの上で変えたセル(編集 / 貼り付け / `Delete` のクリア /
   * フィルハンドル / チェックボックス / `renderCell` の `setValue` / 元に戻す・やり直す /
   * ハンドルの `applyRows`)を保存済みの値と比べ、違うセルの左上に三角、その行の行番号の左上に点、
   * 既定の下部バーに「未保存 2 行・3 セル」を出す。打ち直して保存済みの値へ戻したセルは印が消える。
   * 保存に送る内容はハンドルの `getChanges()`、保存したら `markChangesSaved()`、やめるなら
   * `revertChanges()`。clientSide(`rows` + `onRowsChange`)で `rowKeyGetter`
   * があるときだけ効く(行のキーで追うため。無いときと serverSide では何もせず、開発時に警告)。
   * `true` で追うのはセルの値の変更だけで、行の追加・削除は追わない。`{ rows: true }` で、
   * グリッドで足した行と消した行も追う(1.10.0 から。`{}` は `true` と同じ)。`{ baseline }` で、
   * 渡した行の配列と今の `rows` を比べた差分を色で見せる(差分の表示。1.13.0 から。`showRemoved` /
   * `changedOnly` / `showOriginal` も。「差分の表示」節)。計算列(`getValue` だけで `setValue`
   * の無い列)は数えない。詳細は「変更の追跡(`trackChanges`)」節。
   *
   * @defaultValue `false`
   */
  trackChanges?: boolean | GridTrackChangesOptions<T> | undefined;
  /**
   * 未保存の行とセルの数(`{ rowCount, cellCount }`。`trackChanges={{ rows: true }}`
   * のときは足した行と消した行の数 `addedCount` / `removedCount` も)
   * が変わったときに呼ばれる(保存ボタンの有効 / 無効など。1.8.0 から)。最初に描いたときは呼ばない(0
   * のまま)。1 件以上を知らせた後にグリッドを外すと 0 件を知らせる(作り直したグリッドは 0
   * 件から始まるので、親が持つ件数を戻す)。`trackChanges` が効いているときだけ。
   */
  onChangesChange?: ((summary: GridChangesSummary) => void) | undefined;
  // 追加(1.13.0 / 範囲の飾り): 行のキーと列のキーで決めた範囲に枠と名札を描く(見せるだけ)。
  /**
   * **範囲の飾り**(1.13.0 から)。行のキーと列のキーで決めた範囲に枠と名札を描く(見せるだけ。
   * 選択・編集・コピー・エクスポートには関わらない)。`GridRangeDecoration` =
   * `{ id, rowKeys, columnKeys, color?, label?, labelColor?, fill?, lineStyle?: 'solid' | 'dashed' }`。
   * 並べ替えや絞り込みの後も今の表示の位置に描き、同じ `id` の範囲が変わると枠が滑る。
   * 詳細は「範囲の飾り(`rangeDecorations`)」節。
   */
  rangeDecorations?: readonly GridRangeDecoration[] | undefined;
  /**
   * 複数セル範囲選択。
   *
   * @defaultValue `true`
   */
  enableRangeSelection?: boolean | undefined;
  // ── 追加(行選択): チェックボックス行選択(セル範囲選択とは別レイヤー)──
  //   参照性能を落とさない設計(判定 O(1) / 全選択は除外集合)。既定 false で完全に無効。
  //   有効時は行ヘッダ(行NO)ガターが行選択のヒット領域になり、Excel 風のガター起点セル範囲
  //   選択は off になります(ボディ側セルのドラッグ範囲選択は不変)。
  // 行選択を有効化するマスタースイッチです(既定 false)。
  /**
   * チェックボックス行選択の有効化(マスタースイッチ)。`true` で行ヘッダ(行NO)
   * ガターが行選択のヒット領域になり、Excel 風のガター起点セル範囲選択は
   * off(ボディ側セルのドラッグ範囲選択は不変)。判定は O(1)・全選択は除外集合でキーを列挙しない(1M
   * 行でも一定コスト)。
   *
   * @defaultValue `false`
   */
  enableRowSelection?: boolean | undefined;
  // 単一/複数の選択モードです(既定 'multiple')。single は常に 1 行だけ。
  /**
   * 単一/複数の選択モード。single は常に 1 行。multiple はクリックでトグル、
   * shift+クリック/ガタードラッグで範囲選択。
   *
   * @defaultValue `'multiple'`
   */
  rowSelectionMode?: RowSelectionMode | undefined;
  // ヘッダの全選択チェック(tri-state)の有効化です。
  //   既定は enableRowSelection && rowSelectionMode==='multiple'。
  /**
   * ヘッダ左上コーナーの全選択チェック(tri-state: none/some/all)の有効化。clientSide
   * のフィルターで行が隠れている間は、見えている行だけを選ぶ / 外す(印も見えている行だけで決める)。
   * ツリーデータ(`treeData`)では、絞り込みで当たった行の全部(閉じた中の行も入れ、
   * 当たっていない親は入れない。1.9.0 から)。
   *
   * @defaultValue `enableRowSelection && multiple`
   */
  enableSelectAllRows?: boolean | undefined;
  // controlled: 行選択の記述子です(指定時は controlled。未指定は内部 state=uncontrolled)。
  //   include=これらを選択 / exclude=全選択のうち除外。全選択をキー列挙せず表現できます。
  /**
   * **controlled** の行選択記述子。`{ type:'include', rowKeys }`=これらを選択 /
   * `{ type:'exclude', rowKeys }`=全選択のうち除外。全選択をキー列挙せず表現できる。指定時は
   * controlled(内部 state を使わない)。
   */
  rowSelection?: RowSelectionModel | undefined;
  // controlled 簡易版: 選択キー配列です({ type:'include', rowKeys } の糖衣)。
  //   rowSelection と併用時は rowSelection を優先します。全選択(exclude)は表現できません。
  /**
   * controlled 簡易版(`{ type:'include', rowKeys }` の糖衣)。`rowSelection` と併用時は
   * `rowSelection` を優先。全選択(exclude)は表現不可。
   */
  selectedRowKeys?: GridRowKey[] | undefined;
  // 選択変化の通知です(controlled/uncontrolled いずれでも発火)。
  /**
   * 行選択変化の通知(controlled/uncontrolled いずれでも発火)。通知の中でハンドルの
   * `getSelectedRowKeys()` / `getSelectedRowData()` / `getSelectedRowCount()` などを呼ぶと、
   * 新しい選択を返す。
   */
  onRowSelectionChange?: ((model: RowSelectionModel) => void) | undefined;
  /**
   * グローバルフィルター**機能**の有効化。`false` で機能が無効になり、
   * 既定トップバーのフィルター入力欄も出ない(summary は `showTopBarSummary` に従う。
   * トップバー自体を消すには `showTopBar=false`)。
   *
   * @defaultValue `true`
   */
  enableGlobalFilter?: boolean | undefined;
  // 追加(1.1.0 / AP-08): グローバルフィルターが照らし合わせる文字です(既定 'value' = 値の文字)。
  /**
   * グローバルフィルターが照らし合わせる文字(1.1.0 から)。`'value'` はセルの値の文字(1.0
   * までと同じ)、`'display'` は画面の文字(列の `valueFormatter` の結果。無い列は値の文字)、`'both'`
   * はどちらか(値と表示名が別の列で、コードでも表示名でも探せる)。状態チップの
   * `label`・`renderCell` の中身は見ない。clientSide だけ(serverSide
   * ではグローバルフィルターの文字をサーバーへ渡すだけ。`manualFiltering` でも絞り込まない)。
   * 詳細は「値と表示名が別の列」節。
   *
   * @defaultValue `'value'`
   */
  globalFilterMatch?: GridGlobalFilterMatch | undefined;
  /**
   * 列ごとのフィルター。
   *
   * @defaultValue `true`
   */
  enableColumnFilter?: boolean | undefined;
  // 追加(date-input): dateSet フィルター条件の日付入力(ネイティブ <input type="date">)を
  //   利用側コンポーネント(Mantine DatePickerInput 等)へ差し替えるスロットです。
  //   未指定はネイティブ input(従来挙動)。値の契約は FilterDateInputContext を参照。
  //   ポップアップを body 直下ポータルへ出すピッカーは、外側クリック判定から除外するため
  //   ポップアップ要素へ data-ssg-filter-keep-open 属性を付与するか、ピッカーの
  //   withinPortal 相当を無効化して popover 内に描画すること(どちらでも可)。
  /**
   * dateSet フィルター条件の日付入力を利用側コンポーネント(Mantine `DatePickerInput` 等)
   * へ差し替えるスロット。既定は内製フィールド(自由入力 + ドリルアップカレンダー)。詳細は
   * GridColumn の「dateSet の日付入力(既定 UI)」「日付入力の差し替え(renderFilterDateInput)」
   * 節と[ソートとフィルター](https://spreadsheet-grid.vercel.app/docs/guides/filter-sort)。
   *
   * @defaultValue 内製の日付フィールド
   */
  renderFilterDateInput?: ((ctx: FilterDateInputContext) => F['node']) | undefined;
  // 追加(async-options): set / select / 複合列の候補を非同期に供給するコールバックです(DB の DISTINCT 等)。
  //   優先順位は column.filterOptions(静的)> getFilterOptions > rows からの自動収集。popover を開くたびに
  //   呼び、閉じる / 列切替で signal を abort。読み込み中 / 失敗(再試行)/ 打ち切りの表示は popover が持つ。
  //   非同期候補の列は反転(exclude)可。clientSide / serverSide どちらでも使える(serverSide の
  //   「候補が未指定」表示の代わりになる)。
  /**
   * set / select / 複合(numberSet / textSet / dateSet)列の候補を**非同期に供給**する(DB の DISTINCT
   * など)。popover を開くたびに
   * `{ columnKey, column, columnFilters(自列を除く他列の有効フィルター), globalText, signal }`
   * で呼ばれ、閉じる / 列切替で `signal` が abort される(ライブラリはキャッシュしない)。読み込み中
   * / 失敗(再試行)/ 打ち切り(`truncated`)の表示は popover が持つ。優先順位は
   * `column.filterOptions`(静的)> `getFilterOptions` > rows 自動収集。非同期候補の列は反転(exclude)
   * 可。clientSide / serverSide 両対応。詳細は「ソートとフィルター」ガイド。
   */
  getFilterOptions?: ((params: GetFilterOptionsParams<T, F>) => Promise<GetFilterOptionsResult>) | undefined;
  // 追加(1.17.0 / 見出しのフィルター欄): 列見出しの下のフィルター欄の段と、その高さ。
  /**
   * **見出しのフィルター欄**(1.17.0 から)。列見出しの下に 1 段足し、列ごとにフィルターの欄を置く。
   * 欄は列フィルターの状態をそのまま読み書きする(フィルター画面・チップ・`applyState` とそろう)。
   * 文字は「含む」、数は `>1000` / `10..20` などの式、日付は `>=2026-12-01` などの式で、打ち終えて
   * 300ms 後か `Enter` で絞る。select / set の列はフィルター画面を開くボタン。`{ operators: true }`
   * で欄の左に条件のボタン(含む・等しい・以上 など)を出す。列ごとには列の `headerFilter`。
   * `enableColumnFilter` が `false` のときは出さない。
   * 詳細は「見出しのフィルター欄(`headerFilters`)」節。
   */
  headerFilters?: boolean | GridHeaderFiltersOptions | undefined;
  /**
   * 見出しのフィルター欄(`headerFilters`)の段の高さ(px。1.17.0 から)。
   * 書かなければ列見出しの行と同じ高さ。
   *
   * @defaultValue `headerHeight`
   */
  headerFilterHeight?: number | undefined;
  // 追加(1.17.0 / 2 つの条件): 1 つの列に置ける条件の数。
  /**
   * 1 つの列に置ける条件の数(1.17.0 から)。`2` でフィルター画面に「＋ 条件を追加」を出し、2
   * つ目の条件を「かつ(AND)」「または(OR)」でつなげる。text / date の列は条件の種類(含む / 等しい /
   * で始まる / で終わる / 空白 / 空白でない)も選べる。列の `filterConditions` が先。select / set /
   * custom の列では効かない。詳細は「2 つの条件(`filterConditions`)」節。
   *
   * @defaultValue `1`
   */
  filterConditions?: 1 | 2 | undefined;
  /**
   * ソート機能の有効化。ソートは列メニュー(⋮)の「昇順 / 降順で並び替え」と「並び替えを管理…」
   * パネルから行う(ヘッダー本体のクリックは列範囲選択。`Shift` を押しながら見出しを押すと、
   * 選ぶのではなくその列を並べ替えに足す = 押すたびに昇順 → 降順 → 外す)。`false`
   * でメニューのソート項目が消え、`applyState` 等で載った `sort` も適用されない。
   * ソート順は値で決まり、数値として解釈できる値 → 文字列(日本語照合・数字は数値順)→ 空白セル(null
   * / undefined / 空文字)の順。**空白セルは昇順でも降順でも末尾**(Excel と同じ)。
   *
   * @defaultValue `true`
   */
  enableSorting?: boolean | undefined;
  // 追加(manual-mode): 列 / グローバルフィルターの「絞り込み」をグリッドで行わない(既定 false)。
  //   フィルター UI(popover / チップバー / フィルター管理 / フィルター中の印)と状態
  //   (GridState.filters / onStateChange / onFiltersChange)は従来どおり動き、行の絞り込みだけを外部
  //   (サーバ側 WHERE 等)へ委ねる用途。rows は渡した件数・順のまま表示される。rows が 0 件でフィルターが
  //   載っているときは noMatchingRowsText を出す。serverSide(dataSource)では元々グリッドが絞らないため無視。
  /**
   * 列 / グローバルフィルターの**絞り込みをグリッドで行わない**(手動フィルターモード)。フィルター
   * UI(popover / チップバー / フィルター管理 / フィルター中の印)と状態(`GridState.filters` /
   * `onStateChange`)は従来どおり動き、`rows` は渡した件数・順のまま表示される(絞り込みはサーバ側
   * WHERE 等の外部責務)。`rows` が 0 件でフィルターが載っているときは `noMatchingRowsText` を表示。
   * serverSide(`dataSource`)では無視。詳細は「ソートとフィルター」ガイド。
   *
   * @defaultValue `false`
   */
  manualFiltering?: boolean | undefined;
  // 追加(manual-mode): ソートの並べ替えをグリッドで行わない(既定 false)。ソート UI(ヘッダーの矢印 /
  //   列メニュー)と状態(GridState.sort / onStateChange / onSortChange)は従来どおり動き、rows は渡した順の
  //   まま表示される。再マウントなしで切り替えられる(false へ戻すと即座にクライアントソートが適用される)。
  //   ラベル行の sortMode と行ドラッグの可否は「実際に並べ替えているか」で判定するため、手動ソート中は
  //   非ソート扱い(行ドラッグは rows 順のまま操作可能)。serverSide では無視。
  /**
   * ソートの**並べ替えをグリッドで行わない**(手動ソートモード)。ソート UI と状態(`GridState.sort` /
   * `onStateChange`)は従来どおり動き、`rows` は渡した順のまま。再マウントなしで切り替え可(`false`
   * へ戻すと即座にクライアントソートが適用)。手動ソート中はラベル行の `sortMode` 連動 /
   * 行ドラッグの無効化は起きない(並べ替えていない扱い)。serverSide では無視。
   *
   * @defaultValue `false`
   */
  manualSorting?: boolean | undefined;
  // 追加(①): 列幅の手動リサイズ可否のグリッド既定です(既定 true=現行挙動)。
  //   各列の column.resizable が未指定のとき本値を継承します(column.resizable ?? enableColumnResize)。
  /**
   * 列幅の手動リサイズ可否のグリッド既定。各列 `resizable`
   * 未指定時に継承(`column.resizable ?? enableColumnResize`)。
   *
   * @defaultValue `true`
   */
  enableColumnResize?: boolean | undefined;
  // 追加: データ投入時に全列幅を内容へ自動フィットさせるモードです(既定 false)。
  //   詳細と suppressAutoSize / autoHeight 列の除外については AutoSizeColumnsMode を参照。
  /**
   * データ投入時に全列幅を内容へ自動フィット。`'onMount'`=初回にデータが載った一度きり /
   * `'onDataChange'`=`rows`(参照)が変わるたび(= データ差し替えのたび。手動リサイズは上書き) /
   * `false`=無効。計測は列メニュー「すべての列の幅を自動調整」と同一エンジン(`suppressAutoSize` /
   * `autoHeight` 列は除外)。フィルター / ソート / 列並べ替えでは再フィットしません。
   * グリッドが描かれていない間(`display: none` の中。隠したタブなど)は測らずに待ち、
   * 描かれたときに測ります(1.0.1 から。1.0.0 は幅 0 のまま測って列を縮めていました)。
   * serverSide(`dataSource`)では無効。詳細は「flex と autoSize」節。
   *
   * @defaultValue `false`
   */
  autoSizeColumns?: AutoSizeColumnsMode | undefined;
  // 追加: セル内容が省略(…)される列で、ホバー時に全文ツールチップを表示します(既定 false)。
  //   対象は既定テキストセルのみ(renderCell 列 / autoHeight 折り返し列は対象外)。表示はホバー時に
  //   scrollWidth > clientWidth を判定し、実際にクリップされているセルのみ出します(全文はセルの
  //   表示テキストをそのまま使用)。既存のカスタムツールチップ機構(data-ssg-tooltip)を共有します。
  /**
   * セル内容が省略(…)される列で、ホバー時に全文ツールチップを表示。
   * 対象は既定テキストセルのみ(`renderCell` 列 / `autoHeight` 折り返し列は対象外)。表示はホバー時に
   * `scrollWidth > clientWidth` を判定し、実際にクリップされているセルのみ。
   * 既存のカスタムツールチップ(`data-ssg-tooltip`)を共有。詳細は「ツールチップ」節。
   *
   * @defaultValue `false`
   */
  showCellOverflowTooltip?: boolean | undefined;
  // 追加(validation 表示制御): invalid マーク(背景 + コーナーマーカー + ホバーツールチップ)を
  //   表示するかどうかです。既定 true = 現行挙動(常時リアルタイム表示)。false では表示を出さず、
  //   可視セルごとの validate 評価もスキップします(評価結果はマーク表示にしか使わないため)。
  //   送信時にだけマークを出す UX は、利用側の state でこの prop を切り替えて実現します
  //   (宣言的・stateless — 表示時導出の設計を維持し、undo / 外部 rows 差し替え後も rows と整合)。
  //   注意: getInvalidCells() は表示状態と無関係に常に全走査で動作します。validationMode 'reject'
  //   の書き込み拒否(エディタのエラーバブル含む)は write 時ゲートであり本 prop の影響を受けません。
  /**
   * invalid マーク(背景 + 右上マーカー + メッセージのツールチップ + セルの `aria-invalid` /
   * `aria-description`)の表示可否。`false` で非表示 + 可視セルの検査(`validate` と number の `min`
   * / `max` / `integer`)の評価スキップ。`getInvalidCells()` と `validationMode: 'reject'`
   * の書き込み拒否には影響しない(独立経路)。「送信時にだけマークを出す」UX は利用側 state で本 prop
   * を切り替えて実現(「バリデーション」節のレシピ参照)。
   *
   * @defaultValue `true`
   */
  showValidationMarks?: boolean | undefined;
  // 追加(UI hover): 行ホバー時に行全体を薄くハイライトします。既定 true。
  /**
   * 行ホバー時に行全体を薄くハイライト。
   *
   * @defaultValue `true`
   */
  enableRowHover?: boolean | undefined;
  // 追加(proposals ⑩): 行ホバーの controlled 値です(ビュー行 index / null = ホバーなし)。
  //   指定時は内部 state を使わず、この値でハイライトします(optionally controlled。pointer 由来の
  //   変化は onHoveredRowChange で通知のみ)。enableRowHover: false のときは無視されます
  //   (ハイライトしない / 通知しない)。一時的な UI 状態のため GridState(getState / applyState)
  //   とハンドルには載せません。
  /**
   * 行ホバーの controlled 値(ビュー行 index / `null` = ホバーなし)。指定時は内部 state
   * を使わずこの値でハイライトし、pointer 由来の変化は `onHoveredRowChange` で通知のみ(optionally
   * controlled)。`enableRowHover: false` のときは無視(ハイライトも通知もしない)。一時的な UI
   * 状態のため `GridState` / ハンドルには載らない。
   */
  hoveredRowIndex?: number | null | undefined;
  // 追加(proposals ⑩): 行ホバーが変わったときの通知です(uncontrolled でも呼ばれます)。
  //   viewRowIndex はフィルター / ソート適用後のビュー行 index です。同値では発火しません
  //   (pointerenter は同一行内のセル跨ぎでも来るため)。source は将来の拡張用です(現状 'pointer' のみ)。
  /**
   * 行ホバーが変わったときの通知(uncontrolled でも呼ばれる)。`viewRowIndex` はフィルター /
   * ソート適用後のビュー行 index。同値では発火しない(pointerenter
   * は同一行内のセル跨ぎでも来るため)。用途: 複数グリッド間のホバー同期など。
   */
  onHoveredRowChange?: ((
    viewRowIndex: number | null,
    ctx: { source: 'pointer' },
  ) => void) | undefined;
  // ── 追加(G-1): セル操作の通知 ──
  //   データセル(データ行 × 利用側の列)の click で呼びます。左ボタンのみ・押した位置と離した位置が同じセルのとき
  //   だけ(範囲選択のドラッグはクリック扱いにしない)。読み取り専用セルでも呼びます。セル内の要素(checkbox 等)の
  //   クリックもそのセルのクリックとして通知します。インライン関数可(エンジンの update 経由で最新を読む)。
  /**
   * データセル(データ行 × 利用側の列)のクリックで呼ばれる。左ボタンのみで、
   * 押した位置と離した位置が同じセルのときだけ呼ばれる(範囲選択のドラッグはクリック扱いにしない)。
   * 読み取り専用セルでも呼ばれ、セル内の要素(checkbox 等)
   * のクリックもそのセルのクリックとして通知する。`params` は
   * `GridCellRef<T>`(`{ row, rowKey, rowIndex, sourceRowIndex, column, columnKey, colIndex, value }`)+
   * `event`(DOM 標準の `MouseEvent`)。列ヘッダー / 行番号 / グループ行 / ラベル行 / 展開行 / SSRM
   * の未ロード行 / 合成列(展開トグル・行ドラッグハンドル)では呼ばれない。インライン関数可。
   * 詳細は「セル操作の通知」節。
   */
  onCellClick?: ((params: GridCellEventParams<T, F>) => void) | undefined;
  //   データセルのダブルクリック(タッチのダブルタップ含む)で、既定の動作(編集開始)の前に呼びます。
  //   読み取り専用セルでも呼びます。params.preventDefault() で既定の動作を止められます。
  /**
   * データセルのダブルクリック(タッチのダブルタップ含む)で、既定の動作(編集可能セルなら編集開始)
   * の前に呼ばれる。読み取り専用セルでも呼ばれる。`params.preventDefault()`
   * で既定の動作を止められる(`params.event.preventDefault()` では止まらない)。対象のセルは
   * `onCellClick` と同じ。インライン関数可。
   */
  onCellDoubleClick?: ((params: GridCellDoubleClickParams<T, F>) => void) | undefined;
  //   由来(クリック / キー操作 / handle.selectCell 等)を問わず、アクティブセルが変わったときに呼びます
  //   (passive タイミング = ペイント後)。アクティブセルが無くなった / データセル以外へ移ったときは null。
  //   (rowKey, columnKey, rowIndex, colIndex)が同じなら呼びません(同じセルへの再設定)。初回マウントでは呼びません。
  /**
   * アクティブセルが変わったときに呼ばれる(クリック / キー操作 / `setActiveCell`
   * など由来を問わない)。アクティブセルが無くなった / データセル以外(グループ行 / ラベル行 /
   * 未ロード行 / 合成列)へ移ったときは `null`。行キー・列キー・位置(`rowIndex` / `colIndex`)
   * がすべて同じなら呼ばれない(同じセルへの再設定)。座標が同じでも、
   * ソートなどでその位置の行が変われば呼ばれる(`activeCellFollows: 'row'` では、
   * 並びが変わってアクティブセルが行に付いて動いただけのときは呼ばれない)。
   * 初回マウントでは呼ばれない。通知はペイント後(クリックでは `onCellClick` より先)。
   * インライン関数可。
   */
  onActiveCellChange?: ((cell: GridCellRef<T, F> | null) => void) | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 B-04): 並びが変わったとき、アクティブセルを表示位置に残すか('position')、行に
  //   付いていかせるか('row')。
  /**
   * 並び(ソート中の値の変化・行の追加 / 削除・行ドラッグなど)が変わったときのアクティブセル(1.2.0
   * から)。`'position'` は表示位置(何行目か)に残り、同じ位置に来た別の行を指す(Excel と同じ。1.1
   * までと同じ)。`'row'` は押した行に付いていく(株価ボードのようにソートしたまま値が変わる表向け)。
   * `'row'` では、アクティブセルの行だけの範囲(同じ行の何列か / その行の行選択)は一緒に動き、
   * 何行かにまたがる範囲は、範囲の中の行が入れ替わったら外してアクティブセルの 1
   * セルにする(選んだつもりの無い行をコピー・削除・貼り付けしないため。
   * アクティブセルの行が動かなくても同じ。範囲の外だけが変わったときはそのまま)。
   * 全部の行にまたがる範囲(`Ctrl+A` など)と列選択はそのまま。
   * 表はスクロールしない(画面の外へ動いたら矢印キーでそのセルまで動く)。
   * 追う行が消えた・絞り込みで隠れたときは位置に残る。選択のドラッグ中は動かさず、
   * 離したときに付いていく。行の追加 / 削除で付いていくには `rowKeyGetter` が要る(無いと行のキーは
   * `rows` の位置なので、上の行を消すと同じキーが別の行を指す)。`onActiveCellChange`
   * は位置だけ動いたときは呼ばれない。clientSide だけ(serverSide は取り直すまで並びが変わらないので
   * `'position'` のまま)。編集中のセルはどちらでも行に付いていく(アクティブセルと選択も一緒に)。
   * `'row'` では、並べ替えの列を編集して確定してその行が動いたとき、`Enter`
   * は確定する前の並びで下にあった行へ、`Tab` は編集した行の隣のセルへ動く(`'position'`
   * は確定した後の並びのその位置の下 / 隣)。
   *
   * @defaultValue `'position'`(差分の表示の `changedOnly` では `'row'`)
   */
  activeCellFollows?: 'position' | 'row' | undefined;
  // 追加(UI hover): 列ヘッダーのホバー時にヘッダーセルを薄くハイライトします。既定 true。
  /**
   * 列ヘッダーのホバー時にヘッダーセルを薄くハイライト。
   *
   * @defaultValue `true`
   */
  enableColumnHeaderHover?: boolean | undefined;
  // 追加(13-A): 列メニュー(「⋮」ボタン + ヘッダー右クリック)の有効化フラグです。
  //             既定は true。メニューからの列固定切替は columns が controlled のため
  //             onColumnsChange が指定されている場合にのみ反映されます
  //             (未指定時はメニュー項目が無効表示になります)。
  /**
   * 列メニュー(⋮ + ヘッダー右クリック)。
   *
   * @defaultValue `true`
   */
  enableColumnMenu?: boolean | undefined;
  // 追加(12-B): フィルター結果 0 行時に表示するテキストです
  //             (AG Grid の "No Matching Rows" オーバーレイ相当)。
  /**
   * フィルター結果 0 行時のオーバーレイ文言。serverSide(`dataSource`)では列 /
   * グローバルフィルターが掛かった状態で 0 件のときにこちら、掛かっていなければ `noRowsText`
   * を出す。
   *
   * @defaultValue `localeText` の `noMatchingRows`(`'一致する行がありません'`)
   */
  noMatchingRowsText?: string | undefined;
  // 追加(12-B): rows 自体が 0 件のときに表示するテキストです
  //             (AG Grid の "No Rows To Show" 相当)。
  /**
   * rows が 0 件のときの文言。
   *
   * @defaultValue `localeText` の `noRows`(`'表示する行がありません'`)
   */
  noRowsText?: string | undefined;
  // 追加(audit V-05): 表(role="grid" の要素)のアクセシブル名。スクリーンリーダーが表を読み上げるときの名前です。
  /**
   * 表(`role="grid"` の要素。ツリーデータでは `role="treegrid"`)のアクセシブル名。
   * スクリーンリーダーが表を読み上げるときの名前で、1
   * 画面に複数のグリッドを置くときは付けておくと区別できる(「アクセシビリティ」節)。
   */
  ariaLabel?: string | undefined;
  // 追加: 上部バー(ツールバー)を表示するかどうかです。既定 true。
  //   false にすると renderTopBar / enableGlobalFilter に関わらず上部バーを一切描画しません
  //   (表示のマスタースイッチ。矛盾指定時は renderTopBar より優先されます)。
  /**
   * 上部バー(ツールバー)の表示有無。`false` で `renderTopBar` / `enableGlobalFilter`
   * に関わらず一切描画しない(表示のマスタースイッチ。矛盾指定時は `renderTopBar` より優先)。
   *
   * @defaultValue `true`
   */
  showTopBar?: boolean | undefined;
  // 追加: 既定トップバーの summary chips(件数/フィルター/ソート)を表示するかどうかです。既定 true。
  //   既定トップバー(renderTopBar 未指定)のときのみ効きます。これと showTopBarFilter の両方が
  //   非表示(かつフィルター入力も出ない)場合、トップバーは描画されません(空バーは出しません)。
  /**
   * 既定トップバーの summary chips(件数/フィルター/ソート)の表示有無。`renderTopBar`
   * 未指定時のみ有効。これと `showTopBarFilter`
   * がともに非表示なら既定トップバーは描画されない(空バーを出さない)。
   *
   * @defaultValue `true`
   */
  showTopBarSummary?: boolean | undefined;
  // 追加: 既定トップバーの Rows / Columns 件数 chips を表示するかどうかです。既定 true。
  //   既定トップバー(renderTopBar 未指定)かつ showTopBarSummary=true のときのみ効きます
  //   (Filter / Sort chips は本値の対象外で、showTopBarSummary に従います)。
  /**
   * 既定トップバーの Rows / Columns 件数 chips の表示有無。`showTopBarSummary=true`(かつ
   * `renderTopBar` 未指定)のときのみ有効。Filter / Sort chips は対象外。
   *
   * @defaultValue `true`
   */
  showTopBarCounts?: boolean | undefined;
  // 追加: 既定トップバーのグローバルフィルター入力欄を表示するかどうかです。既定 true。
  //   既定トップバー(renderTopBar 未指定)のときのみ効きます。enableGlobalFilter=false のときは
  //   本値に関わらず入力欄を出しません(無効な機能の入力欄を出さないため)。
  /**
   * 既定トップバーのグローバルフィルター入力欄の表示有無。`renderTopBar` 未指定時のみ有効。
   * `enableGlobalFilter=false` のときは本値に関わらず非表示。
   *
   * @defaultValue `true`
   */
  showTopBarFilter?: boolean | undefined;
  // 追加: 既定トップバーのグローバルフィルター入力欄の placeholder です。
  //   既定トップバー(renderTopBar 未指定)のときのみ効きます。未指定時は 'グローバルフィルター'。
  /**
   * 既定トップバーのグローバルフィルター入力の placeholder。`renderTopBar` 未指定時のみ有効。
   *
   * @defaultValue `localeText` の `globalFilterPlaceholder`(`'グローバルフィルター'`)
   */
  globalFilterPlaceholder?: string | undefined;
  // 追加: 既定トップバーのグローバルフィルター入力欄の「左アイコン」です。
  //   既定トップバー(renderTopBar 未指定)のときのみ効きます。未指定(undefined)時は組み込みの
  //   検索アイコンを表示します。null を渡すとアイコン無し、任意の ReactNode で差し替え可能です。
  /**
   * 既定トップバーのグローバルフィルター入力の左アイコン。`renderTopBar` 未指定時のみ有効。
   * `undefined`=組み込みの検索(虫眼鏡)アイコン / `null`(など falsy)=アイコン無し / 任意
   * `ReactNode`=差し替え。クリアボタンは入力枠の内側右に `×` で表示され、入力が空のときは出ない。
   *
   * @defaultValue 組み込み検索アイコン
   */
  globalFilterIcon?: F['node'] | undefined;
  // 追加(段階 2 DU-18): 文言(今は上部 / 下部バー)。変えたいキーだけを渡し、ほかは既定(日本語)のまま。
  /**
   * グリッドが自分で出す文言(バー・メニュー・列フィルター・ツールパネル・検索・読み上げの名前・検証のメッセージなど)。
   * 変えたいキーだけを渡す(`{ noRows: 'データがありません' }`)。`{name}` の所は値に置き換わる。
   * 英語は入口 `/locales/en` の `localeTextEn`(`localeText={localeTextEn}`)。
   * キーの一覧は「文言(`localeText`)と英語」節。
   *
   * @defaultValue 日本語
   */
  localeText?: Partial<GridLocaleText> | undefined;
  // 追加: 下部バー(ステータスバー)を表示するかどうかです。既定 true。
  //   false にすると renderBottomBar に関わらず下部バーを一切描画しません
  //   (表示のマスタースイッチ。矛盾指定時は renderBottomBar より優先されます)。
  /**
   * 下部バー(ステータスバー)の表示有無。`false` で `renderBottomBar`
   * に関わらず一切描画しない(表示のマスタースイッチ。矛盾指定時は `renderBottomBar` より優先)。
   *
   * @defaultValue `true`
   */
  showBottomBar?: boolean | undefined;
  // 追加: 既定ボトムバーの Rows / Columns 件数 chips(左側)を表示するかどうかです。既定 true。
  //   既定ボトムバー(renderBottomBar 未指定)のときのみ効きます。右側の Active / Selection /
  //   選択統計 / Cols chips は本値の対象外で常時表示です。
  /**
   * 既定ボトムバーの Rows / Columns 件数 chips(左側)の表示有無。`renderBottomBar`
   * 未指定時のみ有効。右側の Active / Selection / 選択統計 / Cols は対象外。
   *
   * @defaultValue `true`
   */
  showBottomBarCounts?: boolean | undefined;
  // 追加(選択範囲の集計): 2 セル以上を選んだとき、選択範囲の集計(平均 / データの個数 / 合計)を計算して
  //   既定ボトムバーに出すかどうかです。既定 true。false では計算もせず slotContext.selectionAggregates は null。
  /**
   * 2 セル以上を選んだとき、選択範囲の集計(平均 / データの個数 / 合計)を既定ボトムバーの右側(Active
   * / Selection の隣の空き)に出す。数えるのは表示中のデータ行 ×
   * データ列のセルで(フィルターで隠れた行・グループ行・ラベル行・合成列は対象外)、合計 /
   * 平均は数値と数値の文字列だけ(グループ集計と同じ判定)、データの個数は空でないセル。
   * 大きな選択は時間分割で計算し、その間は「集計中…」。SSRM
   * では読み込み済みの行だけで計算し「読み込み済みの行のみ」と添える。`false` では計算もせず
   * `slotContext.selectionAggregates` は `null`(「選択範囲の集計」節)。バーに入りきらない項目は、
   * 途中で切らずに丸ごと出さない(平均 → データの個数 → 合計の順に隠す。1.0.1 から)。
   *
   * @defaultValue `true`
   */
  showSelectionAggregates?: boolean | undefined;
  // 追加(FM-2): フィルターチップバー(適用中の列フィルターをトップバー直下にチップで常時
  //   一覧表示)の表示有無です。既定 false(opt-in)。有効フィルター 0 件のときはバーごと
  //   非表示です(空バーは出しません)。showTopBar とは独立です(トップバー非表示でも出せます)。
  //   チップ本体クリックで対象列へジャンプしてフィルター popover を開き、× でその列を
  //   クリア、末尾の「すべてクリア」は列フィルターのみ対象です(グローバルフィルターは
  //   対象外 = フィルター管理パネルと同じ切り分け)。
  /**
   * フィルターチップバー(適用中の列フィルターをトップバー直下にチップで常時表示)
   * の表示有無(opt-in)。有効フィルター 0 件時はバーごと非表示(空バーは出さない)。`showTopBar`
   * とは独立。チップ本体クリックで対象列へジャンプしてフィルター popover を開き、× で個別クリア、
   * 「すべてクリア」は列フィルターのみ対象(グローバルフィルターは対象外)。
   *
   * @defaultValue `false`
   */
  showFilterChipBar?: boolean | undefined;
  // 追加: Grid 上部カスタム領域です。未指定時は既定ツールバー(summary chips + グローバルフィルター
  //   入力)を表示します。既定バーの内訳は showTopBarSummary / showTopBarFilter で出し分けできます
  //   (フィルター入力は enableGlobalFilter=true が前提)。showTopBar=false のときは本指定に関わらず
  //   描画しません。
  /**
   * 上部バーの差し替え。未指定時は内蔵トップバー(summary chips + フィルター入力。内訳は
   * `showTopBarSummary` / `showTopBarFilter` で制御。フィルター入力は `enableGlobalFilter=true`
   * が前提)。`showTopBar=false` 時は本指定に関わらず描画されない。
   *
   * @defaultValue 内蔵トップバー
   */
  renderTopBar?: ((context: SpreadsheetGridSlotContext<T, F>) => F['node']) | undefined;
  // 追加: Grid 下部カスタム領域です。未指定時は既定ステータスバーを表示します。
  //   showBottomBar=false のときは本指定に関わらず描画しません。
  /**
   * 下部バーの差し替え。未指定時は内蔵ステータスバー。`showBottomBar=false`
   * 時は本指定に関わらず描画されない。
   *
   * @defaultValue 内蔵ボトムバー
   */
  renderBottomBar?: ((context: SpreadsheetGridSlotContext<T, F>) => F['node']) | undefined;
  /** ルート要素の class。 */
  className?: string | undefined;
  // 追加(slot-props): ルート要素(.ssg-root)へのインライン style です(classNames.root の style と
  //   マージし、こちらが後勝ち)。
  /**
   * ルート要素(`.ssg-root`)のインライン style。`classNames.root` の style とマージされ、
   * こちらが後勝ち。
   */
  style?: F['style'] | undefined;
  // 追加(UI CSS移行): パーツ別の追加 className スロット(詳細は GridClassNames)。
  // 変更(slot-props): 各値は `string | { className, style }`(GridSlotProps)を受けます。
  /**
   * パーツ別の追加スロット。各値は `GridSlotProps`(`string | { className?, style? }`)で、StyleX の
   * `stylex.props(...)` の戻り値をそのまま渡せる。全 25
   * スロット配線済み(一覧と規則は「パーツ別スロット」節)。
   * レンダー毎に新しいオブジェクトを渡してもよい(内容の署名で memo)。基底 class
   * は未レイヤー・特異度 (0,1,0)
   * のため同特異度のクラスは読み込み順で決まる(確実な上書きは連結セレクタか `style.layer.css`)。
   * Tailwind CSS v4 のユーティリティはレイヤー(`@layer utilities`)の中にあるので、
   * 読み込み順に関係なく `style.css`(未レイヤー)に負けて効かない。`style.layer.css` +
   * レイヤー順の宣言(`@layer theme, base, ssg-base, components, utilities;`)にするか、`!`
   * を付ける。
   */
  classNames?: GridClassNames<F> | undefined;
  // 追加(UI CSS移行): 行ごとの追加 className を返すコールバック(条件付き行スタイル)。
  //   返り値は行コンテナと各データセルへ付与され、Tailwind 等での行ハイライトに使えます。
  //   (注記: 行ヘッダー「#」セルはヘッダー系スタイルと共有のため現状この対象外です。)
  // 変更(proposals ⑤): 第 3 引数 ctx(RowStyleContext)を追加しました。既存の 2 引数関数は
  //   そのまま動きます(完全後方互換)。ソート / フィルター ON でも source 行基準の突き合わせが
  //   できるよう sourceRowIndex / rowKey を渡します(cellClassName の CellStyleContext と同基準)。
  // 変更(slot-props): 返り値は `{ className, style }` 形(GridSlotProps)も可。style は行コンテナ /
  //   行ヘッダー「#」セル / 各データセルへインラインで付与されます(座標 / 寸法はグリッドが後勝ち)。
  /**
   * 行ごとの追加 class(または `{ className, style }`)。行コンテナ + 行ヘッダー「#」セル +
   * 各データセルに付与され、Tailwind / StyleX での行ハイライトに使える。`style`
   * はインラインで付与され、座標 / 寸法はグリッドが後勝ち(返した style は内容比較で memo される)。
   * 第 3 引数 `ctx` は `{ row, rowIndex, sourceRowIndex, rowKey, isSelected, pinned? }`(「補助型」
   * 節参照)。固定行(`pinnedTopRows` / `pinnedBottomRows`)にも呼ばれ、そのときは `ctx.pinned` が
   * `'top'` / `'bottom'`(`rowIndex` / `sourceRowIndex` は固定行の中の位置)。既存の 2
   * 引数関数もそのまま動く(後方互換)。グループ行は対象外。class と style
   * は行と各セルの両方に付くので、`opacity` / `filter` のように重なる指定は style で返さず、class
   * を返して `.ssg-body-row.<class>` で行だけに当てる(style の `opacity: 0.5` は 0.25 になる)。
   */
  getRowClassName?: ((
    row: T,
    rowIndex: number,
    ctx: RowStyleContext<T>,
  ) => GridSlotProps<F> | undefined) | undefined;
  // ── 追加(detail ②): 展開行(Master/Detail) ──
  //   指定時のみ有効な opt-in 機能です。詳細は DetailRowOptions を参照。
  /**
   * **展開行(Master/Detail)**。マスター行の直下に、行順(view index)を変えずに全幅の帯を差し込み、
   * その中(カード)へ `render` の返す任意の React 要素(自前のサブグリッド / フォーム / 集計パネル等)
   * を描画する。指定時のみ有効で、未指定なら既存の描画・状態・イベント経路は一切変わらない。
   * `{ render, height?, isExpandable?, showToggleColumn?, className? }`。clientSide / serverSide
   * の両方で使える(serverSide の制約は節内)。詳細は「展開行(Master/Detail)」
   * 節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/detail-row)を参照。
   *
   * @defaultValue —(無効)
   */
  detailRow?: DetailRowOptions<T, F> | undefined;
  // 追加(detail ②): 展開中の行キー集合が変わるたびに通知します(開閉の永続化・外部同期用)。
  /**
   * 展開中の展開行のマスター行キー集合が**変化したとき**に呼ばれる(開閉の永続化・外部同期用)。
   * 初回マウントでは発火しない。インライン関数可(latest-ref 経由)。
   */
  onExpandedDetailRowKeysChange?: ((keys: GridRowKey[]) => void) | undefined;
  // ── 追加(label-row ①): ラベル行(見出し / 区切り行) ──
  //   指定時のみ有効な opt-in 機能です。詳細は LabelRowOptions を参照。
  /**
   * **ラベル行(見出し / 区切り行)**。`rows` の中で `isLabelRow(row)` が true
   * の行を「行数に数えない見出し」として、3 ペインを跨ぐ全幅の帯で描画する(中身は `render` で任意の
   * React 要素に差し替え可。横スクロールしても左端に留まる)。編集 / 選択 / コピー /
   * エクスポートの既定対象外で、行番号も消費しない。ソート /
   * フィルターは既定でラベル行から次のラベル行までの区間(セクション)に閉じる(`sortMode`)。
   * `sticky: true` で現在セクションのラベルを列ヘッダー直下に固定。
   * `{ isLabelRow, getLabel, render?, height?, className?, sticky?, sortMode?, keepEmptySections?, exportText? }`。
   * 行グルーピング(`rowGroup`)とは別機能で併用不可。詳細は「ラベル行(見出し / 区切り行)」
   * 節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/label-rows)。
   *
   * @defaultValue —(無効)
   */
  labelRow?: LabelRowOptions<T, F, L> | undefined;
  // ── 追加(合計行 3A): 表の下端に固定する合計行 ──
  //   指定時のみ有効な opt-in 機能です。詳細は TotalRowOptions を参照。
  /**
   * **合計行**。表の下端に合計行を固定表示する(縦スクロールしても動かず、
   * 横スクロールと左右の固定列には付いていく)。列ごとの集計は
   * `GridColumn.aggFunc`(行グルーピングと共通)で決め、
   * フィルター後のデータ行で計算し直す(ラベル行は数えず、グルーピング中は折りたたんだ行も数える)。
   * 合計以外の組み込み集計は値の前に種類(平均 / 最小 / 最大 / 個数)を出す。表示専用(選択 / 編集 /
   * 貼り付け / コピーの対象外)。`true` で既定値、オブジェクトで
   * `{ label?, values?, renderCell?, height?, className? }`。serverSide は計算せず `values`
   * の値だけを出す。エクスポートは `includeTotalRow: true` のときだけ末尾に含める。詳細は「合計行」
   * 節。
   *
   * @defaultValue —(無効)
   */
  totalRow?: boolean | TotalRowOptions<T, F> | undefined;
  // ── 追加(1.1.0 / 固定行): 表の上下に固定する行(rows とは別の配列。表示だけ) ──
  /**
   * **固定行(上)**。列見出しのすぐ下に固定して表示する行(縦スクロールしても動かず、
   * 横スクロールと左右の固定列には付いていく)。目標値・前年の実績・平均のような比べる行を、
   * 本体の行とは別の配列で渡す(`rows` には入れない)。セルは列の `valueFormatter` /
   * `renderCell`(`ctx.pinned` が `'top'`)/ `cellClassName` / 条件付き書式で描く。表示専用(選択 /
   * 編集 / 貼り付け / コピー / キー操作 / セル内検索(`find`)の対象外。並べ替え /
   * フィルターも効かない)。行の高さは `rowHeight`。エクスポートは `includePinnedRows: true`
   * のときだけ。詳細は「固定行」節。
   *
   * @defaultValue —(無効)
   */
  pinnedTopRows?: T[] | undefined;
  /**
   * **固定行(下)**。表の下端(合計行(`totalRow`)があればそのすぐ上。
   * `pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の下)に固定して表示する行。ほかは
   * `pinnedTopRows` と同じ(`ctx.pinned` は `'bottom'`)。
   *
   * @defaultValue —(無効)
   */
  pinnedBottomRows?: T[] | undefined;
  // 追加(1.2.0 / 1.1.0 の確かめ直し RV3-要望): 下の固定行を合計行の上(既定)に置くか下に置くか。
  /**
   * 合計行(`totalRow`)があるときの下の固定行の位置(1.2.0 から)。`'aboveTotal'` は合計行のすぐ上、
   * `'belowTotal'` は合計行の下(小計 → 消費税 → 税込のように、
   * 合計から続けて計算した行を並べるとき)。どちらも表の下端に留まり、
   * 行が少ないときは最後の行の直後に来る。エクスポート(`includePinnedRows`)
   * の行の順と読み上げの順(`aria-rowindex`)も同じ並び。合計行が無いときは何もしない。
   *
   * @defaultValue `'aboveTotal'`
   */
  pinnedBottomRowsPlacement?: 'aboveTotal' | 'belowTotal' | undefined;
  // ── 追加(1.6.0 / 列見出しの多段化): 列見出しの上に重ねるグループの段 ──
  /**
   * **列のグループ(多段の列見出し)**。列見出しの上に、いくつかの列をまとめた見出しの段を足す(1.6.0
   * から)。グループは列の `key`(`children`)で書き、`columns` はそのまま。
   * 段の数は一番深いグループで決まり、
   * グループに入らない列・浅いグループの列・グリッドが足す列(行番号など)
   * の見出しは上の段まで伸びる。左右の固定列の境目をまたぐグループは、
   * ペインごとに分けて名前をそれぞれに出す。列はグループの中でだけ動かせ、
   * グループの見出しの掴み手でグループごと動く(`onColumnsChange` 指定時)。
   * グループの見出しを押すと中の列をまとめて選び(`Shift` で広げる)、
   * 右端を引くと中の列の幅を比のまま変える。`collapsible` のグループは開閉のボタンを出す。
   * 横にスクロールしてもグループの名前は見えている所に留まる。エクスポートは
   * `includeColumnGroups: true` のときだけ。詳細は「列のグループ」節。
   *
   * @defaultValue —(無効)
   */
  columnGroups?: readonly GridColumnGroup<F>[] | undefined;
  /**
   * 列のグループ(`columnGroups`)の段 1 つの高さ(px。1.6.0 から)。
   * 書かなければ列見出しの行と同じ高さ。
   *
   * @defaultValue `headerHeight`
   */
  columnGroupHeaderHeight?: number | undefined;
  /**
   * 列のグループ(`collapsible`)を開閉したときの通知(1.6.0 から)。
   * 開閉のボタン・`setColumnGroupOpen`・`applyState` のどれでも、開閉が変わったグループごとに 1
   * 回呼ぶ(最初の描画では呼ばない)。`params = { groupKey, open, closedGroups }`(`closedGroups`
   * は閉じている開閉できるグループのキーの一覧)。
   */
  onColumnGroupOpenChange?: ((params: ColumnGroupOpenChangeParams) => void) | undefined;
  // ── 追加(1.9.0 / ツリーデータ): 平らな rows と親の行のキーから開閉できる階層の表を作る ──
  /**
   * **ツリーデータ(親子のある行)**。平らな `rows` を、`getParentKey(row)`
   * が返す親の行のキーで木にし、`column` の列のセルを深さぶん字下げして開閉の印を出す(1.9.0 から)。
   * `rowKeyGetter` が要り、clientSide だけ。
   * `{ getParentKey, column, defaultOpenDepth? }`(`defaultOpenDepth` は最初に開く深さ。既定
   * `'all'`)。並べ替えはきょうだいの中で、絞り込みは当たった行とその下の行・そこまでの親を出す。
   * `aggFunc` を書いた列は、子を持つ行のセルに下にある末端の行の集計を出す(読み取り専用)。
   * `rowGroup` / `labelRow` / `enableRowDrag` とは一緒に使えない(ツリーデータが勝ち、
   * 開発時に警告)。詳細は「ツリーデータ」節。
   *
   * @defaultValue —(無効)
   */
  treeData?: GridTreeDataOptions<T> | undefined;
  /**
   * ツリーデータ(`treeData`)の行を開閉したときの通知(1.9.0 から)。`params = { rowKey, open }`。
   * 開閉の印・キー(`Alt+Shift+↓` / `Alt+Shift+↑`)
   * ・`setTreeRowOpen`・`revealRow`・検索の移動で開いた行ごとに 1 回呼ぶ。`expandAllTreeRows` /
   * `collapseAllTreeRows` / `applyState` では呼ばない(今の開閉は `getState().closedTreeRows`)。
   */
  onTreeRowOpenChange?: ((params: TreeRowOpenChangeParams) => void) | undefined;
  // ── 追加(フィルハンドル 1A): 選択範囲の右下の四角を引いて連続データ / コピーで埋める ──
  //   指定時のみ有効な opt-in 機能です。詳細は FillHandleOptions を参照。
  /**
   * **フィルハンドル**。選択範囲(無ければアクティブセル)の右下に小さな四角を出し、
   * 引いた先のセルを**連続データ**(1, 2, 3 … / 日付 / 曜日・月の名前 / `P-001` のような末尾の数)
   * か**セルのコピー**で埋める(Excel のオートフィル)。ドラッグ中は埋める範囲を点線で、
   * いちばん遠いセルへ入る値をポインタの近くに出し、`Ctrl`(Mac は `⌘`)で埋め方を入れ替え、`Escape`
   * でやめる。離したあとは右下のボタンで「連続データ / セルのコピー」を選び直せる(元に戻す 1
   * 回で埋める前へ)。ハンドルのダブルクリックで隣の列に値が続くところまで下へ埋める。
   * 書き込みは貼り付けと同じ規則(編集できないセル・`validate` の reject は飛ばす / undo の対象)。
   * `readOnly` や書き込み先が無い(`onRowsChange` も `dataSource.updateRows` も無い)ときは出さない。
   * `true` で既定、オブジェクトで `{ getFillValue? }`。詳細は「フィルハンドル」節。
   *
   * @defaultValue —(無効)
   */
  fillHandle?: boolean | FillHandleOptions<T, F> | undefined;
  // ── 追加(row-drag ③): 行ドラッグ並び替え ──
  //   true で先頭にドラッグハンドル列(幅 28px の合成列。左固定列があれば左ペイン)を挿入し、
  //   ハンドルを掴んで行を上下へ動かせます(既定 false)。確定時は onRowsChange へ「移動後の
  //   新配列」を渡し(履歴ラッパ経由のため undo/redo 対象)、続けて onRowMove を呼びます。
  //   - clientSide(rows + onRowsChange)専用です。serverSide(dataSource)/ 行グルーピング中 /
  //     onRowsChange 未指定ではハンドル列を出しません。
  //   - ソート / フィルター適用中は表示順と配列順が一致しないため、ハンドルは出したまま操作を
  //     無効化します(淡色 + 理由のツールチップ)。
  //   - 展開行(detailRow)が開いている行は、詳細パネルごと一緒に移動します。
  //   - ドラッグ中はガイド線(挿入位置)とゴーストを表示し、ドロップ後に影響行が新しい位置へ
  //     スライドします(prefers-reduced-motion では即時)。枠外で離す / Escape でキャンセル。
  /**
   * **行ドラッグ並び替え**。先頭にドラッグハンドル列(幅 28px・タイトル無しの合成列。
   * 左固定列があれば左固定側)を挿入し、ハンドル(⋮⋮)を掴んで行を上下へ動かせる。確定時は
   * `onRowsChange` へ移動後の**新配列**を渡し(履歴ラッパ経由 = undo/redo 対象)、続けて `onRowMove`
   * を呼ぶ。clientSide(`rows` + `onRowsChange`)専用で、`dataSource`(serverSide)/ 行グルーピング中 /
   * `onRowsChange` 未指定ではハンドル列を出さない。ソート / フィルター適用中はハンドルを淡色 +
   * 理由ツールチップにして操作を無効化する(列は残る)。詳細は「行ドラッグ並び替え」
   * 節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/row-drag)。
   *
   * @defaultValue `false`
   */
  enableRowDrag?: boolean | undefined;
  // 行ごとにドラッグ可否を決めます(未指定 = 全行可)。false の行にはハンドルを描画しません。
  /**
   * 行ごとのドラッグ可否。`false` の行にはハンドルを描画しない。
   * `ctx = { rowKey, sourceRowIndex }`。
   *
   * @defaultValue 全行可
   */
  isRowDraggable?: ((row: T, ctx: RowDragContext) => boolean) | undefined;
  // 行移動の確定後(onRowsChange の直後)に呼ばれます(サーバ保存 / 監査ログ等)。
  //   命令的 API moveRow() による移動でも呼ばれます。
  /**
   * 行移動の確定後(`onRowsChange` の直後)に呼ばれる。
   * `params = { rowKey, fromIndex, toIndex, rows }`(index は元 `rows` 配列基準、`rows` は
   * `onRowsChange` と同じ新配列参照)。ハンドルの `moveRow()` による移動でも呼ばれる。
   */
  onRowMove?: ((params: RowMoveParams<T>) => void) | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 E-07): 行ドラッグで、そこへ落とせるかを決めます(未指定 = どこでも可)。false の
  //   位置ではガイド線を出さず、離しても動かしません('live' は落とせる最後の位置に留まる)。命令的 API の moveRow() には効きません。
  /**
   * 行ドラッグで、そこへ落とせるか(1.2.0 から)。`false` の位置ではガイド線を出さず、
   * 離しても動かさない(`rowDragMotion: 'live'` は落とせる最後の位置に留まる)。
   * `params = { row, rowKey, fromIndex, toIndex, rowAbove, rowBelow, rows }`(`fromIndex` /
   * `toIndex` は `onRowMove` と同じ、`rowAbove` / `rowBelow` は落とした後に掴んだ行のすぐ上 /
   * すぐ下に来る行(先頭 / 末尾なら `undefined`)、`rows` は動かす前の配列)。
   * 落とす位置が変わるたびに呼ぶので軽い関数にする。ハンドルの `moveRow()` には効かない。
   *
   * @defaultValue どこでも可
   */
  canDropRow?: ((params: RowDropParams<T>) => boolean) | undefined;
  // ── 追加(バッチ②/コンテキストメニュー): セル/行の汎用コンテキストメニュー(完全カスタム) ──
  //   有効化のマスタースイッチです(既定 false=OFF)。他機能の enable* と同じく、機能自体は既定で無効。
  //   false のあいだは getContextMenuItems を渡しても発火せず、右クリックはブラウザ標準メニューのままです。
  //   注記: 現状はまだ機能面/UI 面に改善余地があるため既定 OFF で提供します(利用側で明示 opt-in)。
  /**
   * コンテキストメニュー機能の有効化(マスタースイッチ)。他機能の `enable*` と同じく**既定 OFF**。
   * `false` のあいだは `getContextMenuItems` を渡しても発火せず、
   * 右クリックはブラウザ標準メニューのまま。`true` は `getContextMenuItems`
   * が返した項目のメニュー。`'standard'` は `getContextMenuItems`
   * が無くても標準の項目(切り取り・コピー・貼り付け・行の挿入と削除・内容を消す・メモ・値で絞り込む・並び替え・変更の取り消し)
   * のメニューを出す(1.18.0 から。`getContextMenuItems` があればその項目。`/lite` では
   * `standardContextMenuFeature` も要る)。詳細は「コンテキストメニュー」節。
   *
   * @defaultValue `false`
   */
  enableContextMenu?: boolean | 'standard' | undefined;
  //   右クリック時のみ呼ばれ、返した項目でメニューを描画します(ライブラリは固定の既定項目を持ちません)。
  //   opt-in は enableContextMenu={true} かつ本コールバックの指定の両方が必要です。未指定、または [] を
  //   返したときはブラウザ標準の右クリックメニューへフォールスルーします(空のパネルは表示しません)。
  //   SSRM 未ロード行では開きません。ヘッダー右クリックは列メニュー(enableColumnMenu)が担当し、本メニューは
  //   ボディ(セル/行NO ガター)専用です。
  // 変更(1.18.0): 項目の代わりに標準の項目の名前(GridContextMenuItemName)を返してもよい(混ぜてよい)。
  /**
   * セル/行のコンテキストメニューの項目。右クリックと、アクティブセルでの `Shift+F10` /
   * メニューキー(1.1.0)のときだけ呼ばれ(1 回の操作で 1 回)、返した項目でメニューを描画する。
   * 項目の代わりに標準の項目の名前(`'copy'` / `'separator'` など = `GridContextMenuItemName`)
   * を入れられ、`params.defaultItems`(この表とこの対象で使える標準の項目の名前)
   * を広げて自分の項目と混ぜられる(1.18.0 から)。opt-in は `enableContextMenu={true}`(か
   * `'standard'`)かつ本コールバックの指定。**`[]` を返したとき(名前だけで押せる項目が 1
   * つも無いときも)はブラウザ標準の右クリックメニューへフォールスルー**(空パネルは出さない)。SSRM
   * 未ロード行では開かない。ヘッダー右クリックは列メニュー(`enableColumnMenu`)が担当し、
   * 本メニューはボディ(セル / 行NO ガター)専用。詳細は「コンテキストメニュー」節を参照。
   */
  getContextMenuItems?: ((
    params: GridContextMenuParams<T, F>,
  ) => readonly GridContextMenuEntry<F>[]) | undefined;
  // 追加(バッチ②): コンテキストメニューが実際に開いた直後の通知です(項目が 1 件以上あり表示された場合のみ)。
  /**  */
  onContextMenuOpen?: ((params: GridContextMenuParams<T, F>) => void) | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書いたセルのメモ(利用側が持つ。controlled だけ)と、変わったときの通知。
  //   onCellNotesChange が無い表は見せるだけです。rowKeyGetter が要ります(無ければ効かない)。
  /**
   * 画面で書けるセルのメモ(1.18.0 から)。行のキー × 列のキーの
   * `{ rowKey, columnKey, text, readOnly? }` を利用側が持つ(controlled)。
   * メモのあるセルは右上の印とツールチップ(列の `cellNote` の後ろに改行でつなぐ)。
   * 右クリックの標準の項目「メモを追加 / 編集 / 削除」・`Shift+F2`・ハンドルの `openCellNote`
   * でメモの画面を開く。データの行と利用側の列のセルだけで、`rowKeyGetter` が要る。
   * 行を消してもメモは配列に残る(要らなければ利用側で消す)。`/lite` では `cellNotesFeature`
   * も要る。詳細は GridColumn の「画面で書けるメモ(`cellNotes`)」節。
   */
  cellNotes?: readonly GridCellNote[] | undefined;
  /**
   * メモの画面で足した・直した・消したときに、新しい配列と 1
   * つの変更(`{ type: 'add' | 'edit' | 'delete', rowKey, columnKey, note, previous }`。`type`
   * で分かれる型で、`'add'` は `previous` が `null`、`'delete'` は `note` が `null`、`'edit'`
   * はどちらもメモ)を渡す(1.18.0 から)。`next` を `cellNotes` に戻す。無い表ではメモは見るだけ。
   * `readOnly` の表でもメモは書ける(セルの値ではないため)。メモの変更は元に戻すの履歴に入らない。
   */
  onCellNotesChange?: ((next: GridCellNote[], change: GridCellNoteChange) => void) | undefined;
  // ── 追加(scrollHint): スクロール位置インジケーター ──
  //   スクロール中に「今どの行にいるか」を示すオーバーレイです(既定 undefined = 完全無効)。
  //   true で全部入り(行番号バブル + 行目盛りルーラー)、オブジェクトで個別設定します
  //   (詳細は ScrollHintOptions)。表示は総行数とスクロール位置のみで駆動されるため
  //   clientSide / SSRM の全構成で動作します。装飾オーバーレイ(pointer-events: none)のため
  //   既存のスクロール/クリック操作には一切干渉しません。
  /**
   * **スクロール位置インジケーター**。スクロール中にスクロールバー脇へ行番号バブル(「行 N /
   * 総行数」+ 任意の列値)と行目盛りルーラーを表示し、スクロールバー帯のホバーで「行 N へ」
   * のジャンプ先プレビューを出す。`true`
   * は全既定(`{ bubble: true, ruler: true, scrollbar: true, trigger: 'scroll', minRows: 0 }`)
   * と同義。`minRows` で「表示行数がしきい値以上のときだけ有効」のデータ量ゲートも掛けられる。
   * 表示は総行数とスクロール位置のみで駆動されるため **clientSide / SSRM の全構成で動作**。
   * オーバーレイは `pointer-events: none` で既存操作へ一切干渉しない。
   * 詳細は「スクロール位置インジケーター」
   * 節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/scroll-hint)を参照。
   *
   * @defaultValue —(無効)
   */
  scrollHint?: boolean | ScrollHintOptions<T, F> | undefined;
};