// 追加(1.9.0 / ツリーデータ treeData): 木の列のセルの前置き(深さぶんの字下げ + 開閉の印)と、子を持つ行の集計のある列の
//   セルの中身(下にある末端の行の集計)です(React 版の view/GridTreeCell.tsx と同じ DOM)。どちらもツリーデータの機能
//   (features/treeData)が持ち、シェルの renderCellContent がセルの中身の前 / 代わりに描きます。値はどれも読んだときに引く
//   (行の要素を別の行に使い回しても、部品は作り直さずに中身だけが追従する)。
import { createMemo, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_TREE_DATA_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import {
  formatTotalRowCellText,
  resolveTotalRowCaption,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import { useFeatureLocaleText } from '../context/localeText';
import type { GridColumn } from '../model/gridTypes';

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
//   GridBodyLayer がこの印から始まったものを無視する。動かすと下が少し隠れた行の印が見せるスクロールでずれて開閉しなかった)。
export function GridTreeCellPrefix(props: GridTreeCellPrefixProps): JSX.Element {
  const texts = useFeatureLocaleText<typeof DEFAULT_TREE_DATA_LOCALE_TEXT>();
  // 変更(1.9.0 の実アプリの点検 T4-10): 前後の空白を除き、空なら「行 3」(展開行の印と同じ番号の言い方。React 版と同じ)。
  const label = createMemo(() => {
    const name = props.rowLabel.trim();
    return formatLocaleText(props.open ? texts().collapseTreeRow : texts().expandTreeRow, {
      row: name !== '' ? name : formatLocaleText(texts().treeRowNumber, { row: props.rowNumber }),
    });
  });
  return (
    <>
      <Show when={props.level > 0}>
        <span
          aria-hidden="true"
          class="ssg-tree-indent"
          style={{ width: `calc(var(--ssg-tree-indent) * ${props.level})` }}
        />
      </Show>
      <Show when={props.hasChildren} fallback={<span aria-hidden="true" class="ssg-tree-spacer" />}>
        <button
          type="button"
          tabindex={-1}
          class="ssg-tree-toggle"
          aria-expanded={props.open ? 'true' : 'false'}
          aria-label={label()}
          data-ssg-tooltip={label()}
          onClick={() => props.onToggle(!props.open)}
          // 伝播は止めません(止めると開いているポップアップが外側の pointerdown で閉じない)。
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }
            event.preventDefault();
            (event.currentTarget as HTMLElement).closest<HTMLElement>('.ssg-shell')?.focus({ preventScroll: true });
            props.onPress?.();
          }}
          onDblClick={(event) => event.stopPropagation()}
        >
          {props.open ? '▾' : '▸'}
        </button>
      </Show>
    </>
  );
}

// 子を持つ行の集計のある列のセルの中身(行グルーピングのグループ行・合計行と同じ書式。合計以外は種類を値の前に小さく)。
export function GridTreeAggregateValue<T>(props: { column: GridColumn<T>; value: unknown }): JSX.Element {
  const texts = useFeatureLocaleText<typeof DEFAULT_TREE_DATA_LOCALE_TEXT>();
  const shown = createMemo(() => {
    const column = props.column;
    const kind = typeof column.aggFunc === 'string' ? column.aggFunc : 'custom';
    const text = formatTotalRowCellText(column, { value: props.value, kind });
    return text === '' ? null : { text, caption: resolveTotalRowCaption(kind, texts()) };
  });
  return (
    <Show when={shown()}>
      {(current) => (
        <span
          class="ssg-group-value ssg-tree-aggregate"
          data-ssg-tooltip-overflow={
            current().caption !== undefined ? `${current().caption} ${current().text}` : current().text
          }
        >
          <Show when={current().caption !== undefined}>
            <span class="ssg-group-caption">{current().caption}</span>
          </Show>
          {current().text}
        </span>
      )}
    </Show>
  );
}