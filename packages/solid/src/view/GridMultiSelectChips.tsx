// 追加(1.11.0 / 複数選択): 複数選択(select の multiple)のセルのチップ(multiSelect の機能。React 版の view/GridMultiSelectChips.tsx と
//   同じ DOM と class)。選んだ値の名前を候補の順に並べ、幅が足りないときは切って、ポインタを乗せたら全部の名前をツールチップに
//   出します(data-ssg-tooltip-overflow = 切れているときだけ)。セル内検索の印は名前ごとにシェルが付けます(renderLabel)。
import { For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

export function GridMultiSelectChips(props: {
  labels: readonly string[];
  separator: string;
  renderLabel: (label: string, index: number) => JSX.Element;
}) {
  return (
    <Show when={props.labels.length > 0}>
      <span class="ssg-multi-select-chips" data-ssg-tooltip-overflow={props.labels.join(props.separator)}>
        <For each={props.labels} keyed={false}>
          {(label, index) => (
            <span class="ssg-multi-select-chip">
              <span class="ssg-multi-select-chip-label">{props.renderLabel(label(), index)}</span>
            </span>
          )}
        </For>
      </span>
    </Show>
  );
}