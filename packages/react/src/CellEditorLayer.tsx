import { useState, type CSSProperties, type ReactNode } from 'react';
import type {
  CellEditorContext,
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridColumn,
  GridColumnEditor,
  GridRowKey,
  GridSelectEditorOption,
} from './model/gridTypes';
import { TextCellEditor } from './editors/TextCellEditor';
import { NumberCellEditor } from './editors/NumberCellEditor';
import { SelectCellEditor } from './editors/SelectCellEditor';
import { DateCellEditor } from './editors/DateCellEditor';
import { CustomCellEditor } from './editors/CustomCellEditor';
import type { SearchSelectCellEditor } from './editors/SearchSelectCellEditor';
import type { DateTimeCellEditor } from './editors/DateTimeCellEditor';
import type { MultiSelectCellEditor } from './editors/MultiSelectCellEditor';
import { isDateTimeEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';
import { isSearchSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectEditorState';
import { isMultiSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import { toDateInputValue } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorValues';
import { resolveTypedStartText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorStart';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import type { GridResolvedSlots } from './model/gridTypes';
import { useGridLocaleText } from './hooks/useGridLocaleText';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { LateEditCommitReceiver } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/editController';

// 変更(editor 基盤): EditorCommitDirection は model/gridTypes.ts へ移設しました(公開型化)。
//   既存 import 互換のため re-export を残します。
export type { EditorCommitDirection };

// 変更(10-D): left は「ペイン列領域内ローカル座標」になりました（leadingWidth 非含有）。
type CellEditorRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

// 追加(editor: select): 編集中セルのセッション情報です。SpreadsheetGrid が editingCell から
//   解決して渡します(select の動的 options 解決・初期ハイライト・custom エディタの ctx 用)。
// 追加(context 拡張): sourceRowIndex / rowKey は custom エディタの CellEditorContext へ
//   引き渡すために保持します(rowIndex は view index で、ソート / フィルターで source と別空間)。
export type CellEditorSession<T> = {
  row: T;
  rowIndex: number;
  sourceRowIndex: number;
  rowKey: GridRowKey;
  colIndex: number;
  column: GridColumn<T>;
  value: unknown;
};

// 追加(audit RD-7): 編集セッションの同一性(座標 + 行 / 列のキー)。
type EditorIdentity = {
  row: number;
  col: number;
  rowKey: GridRowKey;
  columnKey: string;
};

type CellEditorLayerProps<T> = {
  rect: CellEditorRect | null;
  headerHeight: number;
  // 変更(10-D): rowHeaderWidth → leadingWidth に一般化しました。
  //             editor は active cell が属するペインの relative コンテナ内へ配置されます。
  leadingWidth: number;
  // 追加(scroll-space 仮想化 修正): 絶対論理 top から差し引く描画ウィンドウ基準オフセット(px)。
  //   no-op では 0(従来と同一配置)。scaling 時のみ正値です(詳細は ActiveCellOverlay と同様)。
  baseOffset?: number;
  // 変更(11-B6): 親が持つのは「編集開始時の初期値」だけになりました。
  //              毎キーストロークのドラフト値は各エディタのローカル state で管理し、
  //              親(SpreadsheetGrid)へは commit 時に最終値だけを渡します。
  //              これにより編集中のタイピングで親（＝3ペイン全体）が再レンダーされなくなります。
  initialValue: string;
  // 追加(editor 基盤): 編集中列のエディタ種別です。未指定は text(従来と同一)。
  editor?: GridColumnEditor<T>;
  // 追加(editor: select): 編集中セルのセッション情報(編集中のみ非 null)。
  editorSession?: CellEditorSession<T> | null;
  // 追加(editor: select): ポータル系エディタへ渡すテーマ修飾子('ssg-theme-dark' | 'ssg-theme-class' | undefined)。
  themeClassName?: string;
  // 追加(slot-props): classNames 由来の解決済みスロット表(cellEditor = 枠 / popover = select 候補)。
  slots?: GridResolvedSlots;
  // 変更(11-B6): (direction?) → (value, direction?) に変更。確定値を引数で受け取ります。
  // 変更(editor 基盤): value を unknown 化しました。組み込みエディタはドラフト文字列を、
  //   将来のカスタムエディタは型付きのドメイン値を直接渡せます(string は commit 側で
  //   列パーサを通し、非 string はそのまま書き込む共通規則 = logic/editorValues.ts)。
  // 変更(validation): 結果(committed / rejected / noop)を返せます。rejected は reject 列の
  //   検証 NG で、各エディタがエラー表示 + 編集継続で扱います(void 戻りも許容)。
  // 変更(1.7.0): select エディタは選んだ候補を添えます(列の fillRow)。
  onCommit: (
    value: unknown,
    direction?: EditorCommitDirection,
    option?: GridSelectEditorOption,
    forwardText?: string,
  ) => EditorCommitResult | void;
  onCancel: () => void;
  // 追加(1.10.0 / Excel のキー): 組み込みの 1 行のエディタ(text / number / date / select)の Ctrl / ⌘ + Enter の一括入力
  //   (core engine/excelShortcutCommands の commitToSelection)。未指定(fillSelection が効かない表)は Enter と同じ。
  onCommitToSelection?: ((value: unknown) => EditorCommitResult | void) | undefined;
  // 追加(1.7.0 / 検索できる選択エディタ): select の search の列で開くエディタ(selectSearch の機能。無ければ今までの select)。
  SearchSelectEditor?: typeof SearchSelectCellEditor | undefined;
  // 追加(1.11.0): time / datetime / picker: 'calendar' の date の列で開くエディタ(dateTimeEditors の機能。無ければ time / datetime は
  //   文字の入力欄、calendar の date はブラウザの日付の入力欄)。
  DateTimeEditor?: typeof DateTimeCellEditor | undefined;
  // 追加(1.11.0 / 複数選択): select の multiple の列で開くエディタ(multiSelect の機能。無ければ文字の入力欄)。
  MultiSelectEditor?: typeof MultiSelectCellEditor | undefined;
  // 追加(1.3.0 / S7-03 / S8-04): エディタの打ちかけを確定する関数を預かる先(core editController の registerDraftFlush)。
  onRegisterFlush?: ((flush: (() => void) | null) => void) | undefined;
  // 追加(1.4.1 / AP-11): custom エディタの、遅れて届く ctx.commit の受け取り口を登録する先(core editController の
  //   registerLateCommitReceiver)。
  onRegisterLateCommit?: ((receiver: LateEditCommitReceiver) => () => void) | undefined;
  // 追加(③): 編集 input の text-align。列 align に追従(右寄せ数値列を編集中も右寄せ維持)。
  align?: 'left' | 'center' | 'right';
  // 追加(enter-move ②): 組み込みエディタの Enter 確定後の移動先です(未指定 = 'down')。
  //   custom エディタはキーバインドが consumer 責務のため対象外(ctx.commit の direction で指定)。
  enterMove?: EditorEnterMove;
  // 追加(見直し): 開いているときの枠の DOM id(編集中のセルが aria-owns で子に持つ)。
  domId?: string;
  // 追加(段階 2 の確かめ直し N3-2): 編集中のセルが上にそろえて描かれているか(複数行のエディタの 1 行目をセルの文字にそろえる)。
  alignTop?: boolean;
  // 追加(1.9.0 / ツリーデータ): 枠の左を空ける幅(CSS の長さ。木の列の字下げと開閉の印を隠さない)。
  leadingInset?: string | undefined;
};

// 追加: 編集中セルの上にエディタを重ねる editor layer です。
// 変更(10-D): ペイン別座標系に対応。
// 変更(editor 基盤): 単一 input からエディタ種別ディスパッチ層になりました。本コンポーネントは
//   「座標計算・セッション検知・種別分岐」だけを担い、input 実体とドラフト state は
//   editors/ 配下の各エディタが持ちます。
export function CellEditorLayer<T>({
  rect,
  headerHeight,
  leadingWidth,
  baseOffset = 0,
  initialValue,
  editor,
  editorSession,
  themeClassName,
  slots,
  onCommit,
  onCancel,
  onCommitToSelection,
  onRegisterFlush,
  onRegisterLateCommit,
  SearchSelectEditor,
  DateTimeEditor,
  MultiSelectEditor,
  align,
  enterMove,
  domId,
  alignTop,
  leadingInset,
}: CellEditorLayerProps<T>) {
  // 追加(英語対応): 文言(localeText)。
  const texts = useGridLocaleText();
  // 変更(editor 基盤): 「新しい編集セッションの開始」検知を、ドラフト直接リセットから
  //   sessionId カウンタ + key 再マウントへ置き換えました。rect の null → 非 null 遷移を
  //   レンダー中に検知して sessionId を進め、子エディタを key={sessionId} で再マウントします。
  //   各エディタは useState(initialValue) で素直にドラフトを初期化でき、同一セルの連続編集
  //   (Esc → 再 F2 等)でも前回ドラフトが残りません。
  // 実装メモ: 「レンダー中に過去の props と比較して state を調整する」React 公式パターンです
  //   (StrictMode 安全・従来実装と同型)。commit / cancel で必ず rect が null に戻るため、
  //   「null → 非 null」は常に新セッションを意味します。
  const isOpen = rect !== null;
  const [prevOpen, setPrevOpen] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  // 修正(audit RD-7): 編集を閉じずに別のセルの編集が始まったとき(フォーカスを持たない custom エディタ中に別セルを
  //   ダブルクリック等)も新しいセッションとして再マウントし、前のセルのドラフトを持ち越しません。判定は
  //   「座標と行 / 列のキーが両方変わった」とき。編集中の rows / columns 差し替え(監査 RD-1)は、同じ座標で
  //   キーだけ変わる 1 レンダー(再ターゲット前)→ 同じキーで座標だけ変わる(再ターゲット後)の順に来るため、
  //   どちらの段でも再マウントせずドラフトを保ちます。
  const identity: EditorIdentity | null =
    isOpen && editorSession
      ? {
          row: editorSession.rowIndex,
          col: editorSession.colIndex,
          rowKey: editorSession.rowKey,
          columnKey: editorSession.column.key,
        }
      : null;
  const [prevIdentity, setPrevIdentity] = useState<EditorIdentity | null>(null);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    setPrevIdentity(identity);
    if (isOpen) {
      setSessionId(sessionId + 1);
    }
  } else if (identity !== null) {
    if (prevIdentity === null) {
      setPrevIdentity(identity);
    } else {
      const moved = identity.row !== prevIdentity.row || identity.col !== prevIdentity.col;
      const rekeyed =
        !Object.is(identity.rowKey, prevIdentity.rowKey) || identity.columnKey !== prevIdentity.columnKey;
      if (moved) {
        setPrevIdentity(identity);
        if (rekeyed) {
          setSessionId(sessionId + 1);
        }
      }
    }
  }

  if (!rect) {
    return null;
  }

  // 変更(UI CSS移行): wrapper は座標のみインライン。zIndex / pointerEvents と input の静的
  //   スタイルは styles.css(.ssg-cell-editor / .ssg-cell-editor-input)へ。枠色は accent 追従。
  const wrapperStyle: CSSProperties = {
    position: 'absolute',
    left: leadingInset ? `calc(${leadingWidth + rect.left}px + ${leadingInset})` : leadingWidth + rect.left,
    top: headerHeight + rect.top - baseOffset,
    width: leadingInset ? `calc(${rect.width}px - ${leadingInset})` : rect.width,
    height: rect.height,
  };

  // 追加(audit V-05)/ 変更(1.0.1 / 2026-11-09 実アプリの総点検 AP-34): 「(列名) を編集」。枠の group と組み込みのエディタの
  //   入力欄の両方の名前にします(これまでは入力欄に名前が無く、axe の label(critical)が出ていた)。
  const editLabel = editorSession
    ? formatLocaleText(texts.editCell, { column: editorSession.column.title || editorSession.column.key })
    : undefined;

  // 追加(editor 基盤): エディタ種別ディスパッチです。未指定 / 'text' は従来の text エディタ。
  let editorNode: ReactNode;
  if (DateTimeEditor && isDateTimeEditor(editor)) {
    // 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): セルの値と、印字キー / IME の確定で開いたかを見分ける初期値を渡します。
    editorNode = (
      <DateTimeEditor
        key={sessionId}
        ariaLabel={editLabel}
        editor={editor as Parameters<typeof DateTimeCellEditor>[0]['editor']}
        columnTitle={editorSession ? editorSession.column.title || editorSession.column.key : ''}
        value={editorSession ? editorSession.value : initialValue}
        initialValue={initialValue}
        popoverSlot={slots?.popover}
        enterMove={enterMove}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        themeClassName={themeClassName}
        cellHeight={rect.height}
        alignTop={alignTop}
        cellTop={rect.top}
        cellLeft={rect.left}
      />
    );
  } else if (MultiSelectEditor && editor?.type === 'select' && isMultiSelectEditor(editor)) {
    // 追加(1.11.0 / 複数選択): 値は候補の value の配列。打って絞る入力欄は search(書いていなければ loadOptions があるとき)。
    const loadOptions = editor.loadOptions;
    editorNode = (
      <MultiSelectEditor
        key={sessionId}
        ariaLabel={editLabel}
        popoverSlot={slots?.popover}
        enterMove={enterMove}
        options={
          typeof editor.options === 'function'
            ? editorSession
              ? editor.options(editorSession.row)
              : []
            : editor.options
        }
        value={editorSession?.value}
        search={editor.search ?? loadOptions !== undefined}
        load={
          loadOptions && editorSession
            ? (query, signal) =>
                loadOptions({
                  query,
                  row: editorSession.row,
                  rowKey: editorSession.rowKey,
                  column: editorSession.column,
                  signal,
                })
            : undefined
        }
        initialText={editorSession ? resolveTypedStartText(initialValue, editorSession.value) : undefined}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        themeClassName={themeClassName}
        cellHeight={rect.height}
        alignTop={alignTop}
        cellTop={rect.top}
        cellLeft={rect.left}
      />
    );
  } else if (editor?.type === 'number') {
    editorNode = (
      <NumberCellEditor
        key={sessionId}
        ariaLabel={editLabel}
        enterMove={enterMove}
        initialValue={initialValue}
        min={editor.min}
        max={editor.max}
        step={editor.step}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        cellHeight={rect.height}
        alignTop={alignTop}
      />
    );
  } else if (editor?.type === 'date') {
    // date は現セル値から開始します(editorSession 不在時のみ initialValue でフォールバック)。
    // 変更(1.0.2 / 2026-11-09 実アプリの総点検 J-12): 文字から打ち始めたとき(初期値がセル値の文字列と違う。select の initialText と
    //   同じ判定)は、その文字を initialText で渡し、エディタは文字の欄で開きます(これまでは捨てていた)。
    editorNode = (
      <DateCellEditor
        key={sessionId}
        ariaLabel={editLabel}
        enterMove={enterMove}
        initialValue={toDateInputValue(editorSession ? editorSession.value : initialValue)}
        initialText={editorSession ? resolveTypedStartText(initialValue, editorSession.value) : undefined}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        cellHeight={rect.height}
        alignTop={alignTop}
      />
    );
  } else if (editor?.type === 'custom') {
    // custom の ctx は編集セッション情報が揃っているときだけ作ります。変更(1.3.0 / S3-21): 揃っていない間(編集中の位置が一瞬
    //   グループ行を指すときなど)もエディタは外さず、最後の ctx のまま描きます(CustomCellEditor。外すと利用側のエディタが作り
    //   直され、打ちかけが消えていた)。
    const customContext: CellEditorContext<T> | null = editorSession
      ? {
          row: editorSession.row,
          rowIndex: editorSession.rowIndex,
          sourceRowIndex: editorSession.sourceRowIndex,
          rowKey: editorSession.rowKey,
          colIndex: editorSession.colIndex,
          column: editorSession.column,
          value: editorSession.value,
          initialText: initialValue,
          align,
          // void 戻り(モック等)は noop へ正規化して consumer の分岐を単純にします。
          commit: (value, direction) =>
            onCommit(value, direction) ?? { status: 'noop' },
          cancel: onCancel,
        }
      : null;
    editorNode = (
      <CustomCellEditor
        key={sessionId}
        render={editor.render}
        onRegisterFlush={onRegisterFlush}
        onRegisterLateCommit={onRegisterLateCommit}
        context={customContext}
      />
    );
  } else if (editor?.type === 'select' && !isMultiSelectEditor(editor)) {
    // 変更(1.11.0 / 複数選択): multiple の列は、multiSelect の機能が無ければ文字の入力欄(下の text)で開きます。
    // 動的 options(行依存)は編集中の行で解決します(消費側関数はレンダー中に呼ばれるため純粋前提)。
    const options =
      typeof editor.options === 'function'
        ? editorSession
          ? editor.options(editorSession.row)
          : []
        : editor.options;
    // 修正(audit RD-9): 印字キー / IME 確定での開始(初期値がセル値の文字列と異なる)ならタイプアヘッドに使います。
    //   F2 / Enter / ダブルクリックでの開始はセル値の文字列が初期値のため使いません。
    const initialText = editorSession ? resolveTypedStartText(initialValue, editorSession.value) : undefined;
    // 追加(1.7.0 / 検索できる選択エディタ): search の列は打って絞り込むエディタで開きます(機能が無ければ今までの select)。
    const loadOptions = editor.loadOptions;
    editorNode = SearchSelectEditor && isSearchSelectEditor(editor) ? (
      <SearchSelectEditor
        key={sessionId}
        ariaLabel={editLabel}
        popoverSlot={slots?.popover}
        enterMove={enterMove}
        options={options}
        value={editorSession?.value}
        displayText={
          editorSession?.column.valueFormatter?.({
            value: editorSession.value,
            row: editorSession.row,
            column: editorSession.column,
          })
        }
        allowFreeText={editor.allowFreeText === true}
        load={
          loadOptions && editorSession
            ? (query, signal) =>
                loadOptions({
                  query,
                  row: editorSession.row,
                  rowKey: editorSession.rowKey,
                  column: editorSession.column,
                  signal,
                })
            : undefined
        }
        initialText={initialText}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        themeClassName={themeClassName}
        cellHeight={rect.height}
        alignTop={alignTop}
        cellTop={rect.top}
        cellLeft={rect.left}
      />
    ) : (
      <SelectCellEditor
        key={sessionId}
        ariaLabel={editLabel}
        popoverSlot={slots?.popover}
        enterMove={enterMove}
        options={options}
        value={editorSession?.value}
        initialText={initialText}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        themeClassName={themeClassName}
        cellHeight={rect.height}
        alignTop={alignTop}
        cellTop={rect.top}
        cellLeft={rect.left}
      />
    );
  } else {
    editorNode = (
      <TextCellEditor
        key={sessionId}
        ariaLabel={editLabel}
        enterMove={enterMove}
        initialValue={initialValue}
        onCommit={onCommit}
        onCancel={onCancel}
        onCommitToSelection={onCommitToSelection}
        onRegisterFlush={onRegisterFlush}
        align={align}
        // 追加(段階 2 DU-14): editor: { type: 'text', multiline: true } は複数行の入力欄で開きます。
        multiline={editor?.type === 'text' && editor.multiline === true}
        enterKey={editor?.type === 'text' ? editor.enterKey : undefined}
        cellHeight={rect.height}
        // 追加(段階 2 の確かめ直し N2-2): 複数行の入力欄もセルと同じ位置で折り返します。
        wordBreak={editorSession?.column.wordBreak}
        lineBreak={editorSession?.column.lineBreak}
        alignTop={alignTop}
      />
    );
  }

  return (
    <div
      className={cx('ssg-cell-editor', leadingInset && 'ssg-cell-editor--tree-inset', slots?.cellEditor?.className)}
      style={{ ...slots?.cellEditor?.style, ...wrapperStyle }}
      // 追加(audit V-05): エディタは行の外に重ねて描画するため、どの列を編集しているかを名前で伝えます。
      {...(editorSession
        ? { role: 'group', 'aria-label': editLabel }
        : {})}
      // 追加(見直し): 編集中のセルが aria-owns でこの枠を子に持ちます(開いているペインの枠だけ)。
      id={isOpen && editorSession ? domId : undefined}
    >
      {editorNode}
    </div>
  );
}

export default CellEditorLayer;