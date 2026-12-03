// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 下部バーの差分の件数(追加・削除・変更を色の点つきで)と、変更を順に回る
//   ▲ ▼ のボタン(機能 features/diffView の部品。ユーザー判断 D「バーのチップの横に ▲ ▼」)。ボタンはハンドルの
//   goToPrevChange / goToNextChange と同じ動き(押した後もフォーカスはボタンに残す = 続けて押せる)。
import type { MouseEvent } from 'react';
import type { DiffSummaryPart } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/diffView';

type GridDiffBarChipProps = {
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
};

// 押した後にフォーカスをボタンへ戻します(回った所へグリッドがフォーカスを移しても、続けて押せる)。
const keepFocus = (event: MouseEvent<HTMLButtonElement>, run: () => void) => {
  const button = event.currentTarget;
  run();
  if (button.isConnected && button.ownerDocument.activeElement !== button) {
    button.focus({ preventScroll: true });
  }
};

export function GridDiffBarChip({
  parts,
  comparingText,
  separator,
  prevLabel,
  nextLabel,
  canNavigate,
  onPrev,
  onNext,
}: GridDiffBarChipProps) {
  return (
    <>
      <span className="ssg-bar-chip ssg-bar-chip--diff">
        {parts === null
          ? comparingText
          : parts.map((part, index) => (
              <span key={part.kind} className="ssg-bar-diff-part" data-kind={part.kind}>
                {index > 0 ? <span className="ssg-bar-diff-sep">{separator}</span> : null}
                <span className="ssg-bar-diff-count">{part.text}</span>
              </span>
            ))}
      </span>
      <span className="ssg-bar-diff-nav">
        <button
          type="button"
          className="ssg-bar-diff-nav-btn"
          aria-label={prevLabel}
          data-ssg-tooltip={prevLabel}
          disabled={!canNavigate}
          onClick={(event) => keepFocus(event, onPrev)}
        >
          <span aria-hidden="true">{'▲'}</span>
        </button>
        <button
          type="button"
          className="ssg-bar-diff-nav-btn"
          aria-label={nextLabel}
          data-ssg-tooltip={nextLabel}
          disabled={!canNavigate}
          onClick={(event) => keepFocus(event, onNext)}
        >
          <span aria-hidden="true">{'▼'}</span>
        </button>
      </span>
    </>
  );
}