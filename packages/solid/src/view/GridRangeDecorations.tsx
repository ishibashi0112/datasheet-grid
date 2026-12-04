// 追加(1.13.0 / 範囲の飾り rangeDecorations): 行と列のキーで決めた範囲の枠と名札(機能 features/rangeDecorations の部品)。
//   React 版の view/GridRangeDecorations.tsx と同じ DOM と class。位置は core logic/rangeDecorations の枠(ペインローカル。選択
//   範囲の枠と同じ座標系)。見せるだけ(ポインタを受けない・読み上げない = 名札はアクティブセルの説明に足す)。同じ key の枠は
//   同じ要素のまま位置だけを書き換えるので、範囲が変わると滑る(CSS の transition。motion の決まりに従う)。
import { For, Show, createMemo } from 'solid-js';
import type { RangeDecorationFrame } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import { px } from '../primitives/style';

export function GridRangeDecorationFrames(props: {
  frames: readonly RangeDecorationFrame[];
  headerHeight: number;
  leadingWidth: number;
  baseOffset: number;
}) {
  return (
    <For each={props.frames} keyed={(frame) => frame.key}>
      {(frame) => {
        const label = createMemo(() => frame().label);
        return (
          <div
            aria-hidden="true"
            data-ssg-range-decoration={frame().id}
            class={[
              'ssg-range-decoration',
              {
                'ssg-range-decoration--fill': frame().fill,
                'ssg-range-decoration--dashed': frame().dashed,
                'ssg-range-decoration--open-left': frame().openLeft,
                'ssg-range-decoration--open-right': frame().openRight,
                'ssg-range-decoration--open-top': frame().openTop,
                'ssg-range-decoration--open-bottom': frame().openBottom,
              },
            ]}
            style={{
              position: 'absolute',
              left: px(props.leadingWidth + frame().rect.left),
              top: px(props.headerHeight + frame().rect.top - props.baseOffset),
              width: px(frame().rect.width),
              height: px(frame().rect.height),
              '--ssg-range-decoration-color': frame().color,
            }}
          >
            <Show when={label()}>
              {(current) => (
                <span
                  class={[
                    'ssg-range-decoration-label',
                    {
                      'ssg-range-decoration-label--right': current().side === 'right',
                      'ssg-range-decoration-label--inside': current().inside,
                    },
                  ]}
                  style={{
                    '--ssg-range-decoration-label-color': current().color,
                    top: current().offsetTop > 0 ? px(current().offsetTop + 1) : undefined,
                  }}
                >
                  {current().text}
                </span>
              )}
            </Show>
          </div>
        );
      }}
    </For>
  );
}