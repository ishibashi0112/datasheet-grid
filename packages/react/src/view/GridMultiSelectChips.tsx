// 追加(1.11.0 / 複数選択): 複数選択(select の multiple)のセルのチップ(multiSelect の機能)。選んだ値の名前を候補の順に並べ、
//   幅が足りないときは切って、ポインタを乗せたら全部の名前をツールチップに出します(data-ssg-tooltip-overflow = 切れているとき
//   だけ)。色は既定の 1 色(トークン --ssg-multi-select-chip-bg / --ssg-multi-select-chip-text)。セル内検索の印は名前ごとに
//   シェルが付けます(renderLabel)。
import type { ReactNode } from 'react';

export function GridMultiSelectChips({
  labels,
  separator,
  renderLabel,
}: {
  labels: readonly string[];
  separator: string;
  renderLabel: (label: string, index: number) => ReactNode;
}) {
  if (labels.length === 0) {
    return null;
  }
  return (
    <span className="ssg-multi-select-chips" data-ssg-tooltip-overflow={labels.join(separator)}>
      {labels.map((label, index) => (
        <span key={index} className="ssg-multi-select-chip">
          <span className="ssg-multi-select-chip-label">{renderLabel(label, index)}</span>
        </span>
      ))}
    </span>
  );
}