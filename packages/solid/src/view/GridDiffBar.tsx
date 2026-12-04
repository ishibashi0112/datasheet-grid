// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 下部バーの差分の件数(追加・削除・変更を色の点つきで)と、変更を順に回る
//   ▲ ▼ のボタン(機能 features/diffView の部品)。React 版の view/GridDiffBar.tsx と同じ DOM と class。ボタンはハンドルの
//   goToPrevChange / goToNextChange と同じ動き(押した後もフォーカスはボタンに残す = 続けて押せる)。
import { For, Show } from 'solid-js';
import type { DiffSummaryPart } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/diffView';

// 押した後にフォーカスをボタンへ戻します(回った所へグリッドがフォーカスを移しても、続けて押せる)。
const keepFocus = (event: MouseEvent & { currentTarget: HTMLButtonElement }, run: () => void) => {
  const button = event.currentTarget;
  run();
  if (button.isConnected && button.ownerDocument.activeElement !== button) {
    button.focus({ preventScroll: true });
  }
};

export function GridDiffBarChip(props: {
  // null は大きな表を初めて比べている途中(「比べています…」)。
  parts: readonly DiffSummaryPart[] | null;
  comparingText: string;
  separator: string;
  prevLabel: string;
  nextLabel: string;
  // 回る所が無ければ false(ボタンを押せなくする)。
  canNavigate: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <>
      <span class="ssg-bar-chip ssg-bar-chip--diff">
        <Show when={props.parts} fallback={props.comparingText}>
          {(parts) => (
            <For each={parts()} keyed={(part) => part.kind}>
              {(part, index) => (
                <span class="ssg-bar-diff-part" data-kind={part().kind}>
                  <Show when={index() > 0}>
                    <span class="ssg-bar-diff-sep">{props.separator}</span>
                  </Show>
                  <span class="ssg-bar-diff-count">{part().text}</span>
                </span>
              )}
            </For>
          )}
        </Show>
      </span>
      <span class="ssg-bar-diff-nav">
        <button
          type="button"
          class="ssg-bar-diff-nav-btn"
          aria-label={props.prevLabel}
          data-ssg-tooltip={props.prevLabel}
          disabled={!props.canNavigate}
          onClick={(event) => keepFocus(event, props.onPrev)}
        >
          <span aria-hidden="true">{'▲'}</span>
        </button>
        <button
          type="button"
          class="ssg-bar-diff-nav-btn"
          aria-label={props.nextLabel}
          data-ssg-tooltip={props.nextLabel}
          disabled={!props.canNavigate}
          onClick={(event) => keepFocus(event, props.onNext)}
        >
          <span aria-hidden="true">{'▼'}</span>
        </button>
      </span>
    </>
  );
}