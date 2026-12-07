// 追加(G-3): セルのメモ(GridColumn.cellNote)の純粋ロジックです。
//   メモは state を持たず描画時に導出します(validate の mark 表示と同じ方針。描画中のセルだけ評価)。
//   表示はグリッドの既存カスタムツールチップ(data-ssg-tooltip。white-space: pre-line で \n を改行)を使い、
//   入力エラー(validate の mark)と同じセルでは「エラー → 改行 → メモ」の順につなぎます。

// cellNote の戻り値を正規化します。文字列以外 / 空文字 / 空白だけの文字列は「メモなし」(null)。
export const normalizeCellNote = (note: unknown): string | null =>
  typeof note === 'string' && note.trim() !== '' ? note : null;

// 追加(1.18.0 / 画面で書けるメモ): 列のメモ(cellNote)と書いたメモ(cellNotes)をつなぎます(列のメモ → 改行 → 書いたメモ)。
//   セルのツールチップと getExportData の notes が同じ文を使います。どちらも無ければ null。
export const joinCellNoteTexts = (columnNote: string | null, userNote: string | null): string | null =>
  columnNote === null ? userNote : userNote === null ? columnNote : `${columnNote}\n${userNote}`;

// セルのツールチップ文言(data-ssg-tooltip の値)です。どれも無ければ null(属性を付けない)。
// 変更(1.8.0 / 変更の追跡): 未保存のセルの説明(「未保存(変更前: 120)」)を最後につなぎます(エラー → メモ → 未保存)。
export const resolveCellTooltipText = (
  invalidMessage: string | null,
  note: string | null,
  unsaved: string | null = null,
): string | null => {
  let text: string | null = null;
  for (const part of [invalidMessage, note, unsaved]) {
    if (part !== null) {
      text = text === null ? part : `${text}\n${part}`;
    }
  }
  return text;
};