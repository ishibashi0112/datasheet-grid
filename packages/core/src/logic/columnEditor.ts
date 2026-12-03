// 追加(1.11.0 / 行ごとのエディタ): 列のエディタを行ごとに解決する入口です。列の editorForRow (row) => GridColumnEditor | undefined が
//   返した値が editor に勝ち、undefined なら editor を使います。editor を直接読んでいた所(編集の開始・既定のパーサ・組み込みの検査・
//   チェックボックスのセルの描画・imeDirectInput・フィルハンドル・検索の対象外・select の clipboard: 'label'・エクスポートほか)は
//   ここを通します。関数は描く途中で呼ぶので純粋にします(select の options の関数と同じ決まり)。
//   行が手元に無い所(列フィルターの filterType: 'auto' の推定・条件の要約の select の名前・/ai の条件・focusNewRow() の列・
//   開発時の警告)は resolveStaticColumnEditor = 列の editor を使います。
//   editor の型を関数へ広げず別の項目にしたのは、column.editor?.type を読む利用側のコードを型エラーにしないためです。

type RowEditorColumn = { editor?: unknown; editorForRow?: ((row: never) => unknown) | undefined };
// 列の editor の型です(React 版 / Solid 版 / 内部の束縛のどれの列でも使える)。
type EditorOf<C> = C extends { editor?: infer E } ? Exclude<E, undefined> : never;

/**
 * 列のエディタを行で解決する(1.11.0 から)。`editorForRow` があればその行で呼び、返した値が `editor` に勝つ
 * (`undefined` なら `editor`)。行が無い(`undefined`)ときは `editor`。
 */
export const resolveColumnEditor = <C extends RowEditorColumn>(column: C, row: unknown): EditorOf<C> | undefined => {
  const forRow = column.editorForRow as ((row: unknown) => unknown) | undefined;
  if (forRow !== undefined && row !== undefined) {
    const editor = forRow(row);
    if (editor !== undefined && editor !== null) {
      return editor as EditorOf<C>;
    }
  }
  return column.editor as EditorOf<C> | undefined;
};

// 行が無い所の解決(列の editor)。
export const resolveStaticColumnEditor = <C extends RowEditorColumn>(column: C): EditorOf<C> | undefined =>
  column.editor as EditorOf<C> | undefined;

// 行ごとにエディタが変わる列か。
export const hasRowEditor = (column: RowEditorColumn): boolean => typeof column.editorForRow === 'function';

// エディタの種類です(エディタの無い列は 'text'、複数選択の select は 'select:multiple')。行ごとのエディタの列で、行によって
//   種類が違うかを比べるのに使います(編集の間に種類が替わったら取り消す・値を写す先の種類が違えば文字から読む)。
export const editorKindOf = (editor: { type?: unknown; multiple?: unknown } | undefined | null): string => {
  if (editor == null) {
    return 'text';
  }
  const type = String(editor.type);
  return editor.multiple === true ? `${type}:multiple` : type;
};

// この列のどこかの行で、エディタがこの種類になりうるか(editorForRow のある列は true)。行を読む前の早い判定に使います
//   (例: チェックボックスの列でなければ、入力行の下書きの行を作らずに済む)。
export const mayHaveEditorType = (column: RowEditorColumn, type: string): boolean =>
  hasRowEditor(column) || (column.editor as { type?: unknown } | undefined)?.type === type;


// 追加(1.11.0): 時刻・日時・カレンダーの日付のエディタ(dateTimeEditors の機能が開く。無ければ time / datetime は文字の入力欄、
//   date はブラウザの日付の入力欄)か。
export const isDateTimeEditor = <E extends { type?: unknown; picker?: unknown }>(
  editor: E | undefined,
): editor is Extract<E, { type: 'date' | 'time' | 'datetime' }> =>
  editor?.type === 'time' || editor?.type === 'datetime' || (editor?.type === 'date' && editor.picker === 'calendar');