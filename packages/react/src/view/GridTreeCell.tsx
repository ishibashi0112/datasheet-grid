// 追加(1.9.0 / ツリーデータ treeData): 木の列のセルの前置き(深さぶんの字下げ + 開閉の印)と、子を持つ行の集計のある列の
//   セルの中身(下にある末端の行の集計)です。どちらもツリーデータの機能(features/treeData)が持ち、シェルの renderCellContent が
//   セルの中身の前 / 代わりに描きます(セルは flex なので、字下げと印は中身の左に並ぶ = 既定の文字の省略記号はそのまま)。
import type { ReactNode } from 'react';
import type { GridColumn } from '../model/gridTypes';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_TREE_DATA_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import {
  formatTotalRowCellText,
  resolveTotalRowCaption,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';

export type GridTreeCellPrefixProps = {
  // 深さ(一番上 = 0)。
  level: number;
  // 見えている子があるか(無ければ印の代わりに同じ幅の空き)。
  hasChildren: boolean;
  open: boolean;
  // 読み上げの名前の {row}(木の列の文字。空か空白だけなら行番号 = 「行 3」)。
  rowLabel: string;
  // 行番号(1 から。ビューの行の番号 + 1 = 行番号の列と同じ)。
  rowNumber: number;
  onToggle: (open: boolean) => void;
  // 押してフォーカスをグリッドへ移した直後に呼びます(開いたままの custom エディタの編集を終える。展開行の印と同じ)。
  onPress?: (() => void) | undefined;
};

// 字下げと開閉の印。印は Tab の順番に入れません(キーボードでは木の列のセルで Alt+Shift+↓ / ↑)。ダブルクリックは
//   セルの編集の開始へ伝えません(続けて押すと編集が始まっていた = 行グルーピングの印と同じ)。
//   印は開閉だけにして、アクティブセルと選択を動かしません(展開行の印と同じ = dogfood DF-16。セルの pointerdown は
//   GridBodyLayer がこの印から始まったものを無視する)。動かすと、下が少し隠れた行の印を押したときにアクティブセルを
//   見せるスクロールで印が離す前にずれ、click が届かず開閉しなかった(ハーネス t-tree-data で見つけた)。
export function GridTreeCellPrefix({
  level,
  hasChildren,
  open,
  rowLabel,
  rowNumber,
  onToggle,
  onPress,
}: GridTreeCellPrefixProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_TREE_DATA_LOCALE_TEXT>();
  // 変更(1.9.0 の実アプリの点検 T4-10): 前後の空白を除き、空なら「行 3」(展開行の印と同じ番号の言い方)。
  const name = rowLabel.trim();
  const label = hasChildren
    ? formatLocaleText(open ? texts.collapseTreeRow : texts.expandTreeRow, {
        row: name !== '' ? name : formatLocaleText(texts.treeRowNumber, { row: rowNumber }),
      })
    : undefined;
  return (
    <>
      {level > 0 && (
        <span
          aria-hidden="true"
          className="ssg-tree-indent"
          style={{ width: `calc(var(--ssg-tree-indent) * ${level})` }}
        />
      )}
      {hasChildren ? (
        <button
          type="button"
          tabIndex={-1}
          className="ssg-tree-toggle"
          aria-expanded={open}
          aria-label={label}
          data-ssg-tooltip={label}
          onClick={() => onToggle(!open)}
          // 伝播は止めません(止めると開いているポップアップが外側の pointerdown で閉じない)。
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }
            event.preventDefault();
            event.currentTarget.closest<HTMLElement>('.ssg-shell')?.focus({ preventScroll: true });
            onPress?.();
          }}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {open ? '▾' : '▸'}
        </button>
      ) : (
        <span aria-hidden="true" className="ssg-tree-spacer" />
      )}
    </>
  );
}

// 子を持つ行の集計のある列のセルの中身(行グルーピングのグループ行・合計行と同じ書式。合計以外は種類を値の前に小さく)。
export function GridTreeAggregateValue<T>({ column, value }: { column: GridColumn<T>; value: unknown }): ReactNode {
  const texts = useFeatureLocaleText<typeof DEFAULT_TREE_DATA_LOCALE_TEXT>();
  const kind = typeof column.aggFunc === 'string' ? column.aggFunc : 'custom';
  const text = formatTotalRowCellText(column, { value, kind });
  if (text === '') {
    return null;
  }
  const caption = resolveTotalRowCaption(kind, texts);
  return (
    <span
      className={cx('ssg-group-value', 'ssg-tree-aggregate')}
      data-ssg-tooltip-overflow={caption !== undefined ? `${caption} ${text}` : text}
    >
      {caption !== undefined && <span className="ssg-group-caption">{caption}</span>}
      {text}
    </span>
  );
}