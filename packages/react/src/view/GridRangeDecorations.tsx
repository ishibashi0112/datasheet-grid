// 追加(1.13.0 / 範囲の飾り rangeDecorations): 行と列のキーで決めた範囲の枠と名札(機能 features/rangeDecorations の部品)。
//   位置は core logic/rangeDecorations の枠(ペインローカル。選択範囲の枠と同じ座標系)。見せるだけ(ポインタを受けない・
//   読み上げない = 名札はアクティブセルの説明に足す)。枠の線の色はインラインの --ssg-range-decoration-color(飾りの color。
//   無ければトークン --ssg-range-decoration)。同じ key の枠は範囲が変わると滑る(CSS の transition。motion の決まりに従う)。
import type { CSSProperties } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import type { RangeDecorationFrame } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';

type GridRangeDecorationFramesProps = {
  frames: readonly RangeDecorationFrame[];
  headerHeight: number;
  leadingWidth: number;
  baseOffset?: number;
};

export function GridRangeDecorationFrames({ frames, headerHeight, leadingWidth, baseOffset = 0 }: GridRangeDecorationFramesProps) {
  return (
    <>
      {frames.map((frame) => {
        const style: CSSProperties & Record<'--ssg-range-decoration-color', string | undefined> = {
          position: 'absolute',
          left: leadingWidth + frame.rect.left,
          top: headerHeight + frame.rect.top - baseOffset,
          width: frame.rect.width,
          height: frame.rect.height,
          '--ssg-range-decoration-color': frame.color,
        };
        const { label } = frame;
        return (
          <div
            key={frame.key}
            aria-hidden="true"
            data-ssg-range-decoration={frame.id}
            className={cx(
              'ssg-range-decoration',
              frame.fill && 'ssg-range-decoration--fill',
              frame.dashed && 'ssg-range-decoration--dashed',
              frame.openLeft && 'ssg-range-decoration--open-left',
              frame.openRight && 'ssg-range-decoration--open-right',
              frame.openTop && 'ssg-range-decoration--open-top',
              frame.openBottom && 'ssg-range-decoration--open-bottom',
            )}
            style={style}
          >
            {label !== null ? (
              <span
                className={cx(
                  'ssg-range-decoration-label',
                  label.side === 'right' && 'ssg-range-decoration-label--right',
                  label.inside && 'ssg-range-decoration-label--inside',
                )}
              >
                {label.text}
              </span>
            ) : null}
          </div>
        );
      })}
    </>
  );
}