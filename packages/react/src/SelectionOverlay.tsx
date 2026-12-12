import type { CSSProperties } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import type { GridResolvedSlot } from './model/gridTypes';

// 追加: 選択範囲の矩形情報です。
// 変更(10-D): left は「ペイン列領域内ローカル座標」になりました（leadingWidth 非含有）。
//             描画時に leadingWidth を加算して最終 left を求めます。
export type SelectionOverlayRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type SelectionOverlayProps = {
  rect: SelectionOverlayRect | null;
  headerHeight: number;
  // 変更(10-D): rowHeaderWidth → leadingWidth に一般化しました。
  //             行ヘッダーを持つペインでは rowHeaderWidth、それ以外のペインでは 0 が渡されます。
  //             固定列なしの中央ペインでは leadingWidth === rowHeaderWidth となり、
  //             従来と完全に同じ位置に描画されます。
  leadingWidth: number;
  // 追加(scroll-space 仮想化 修正): 絶対論理 top から差し引く描画ウィンドウ基準オフセット(px)。
  //   no-op では 0(従来と同一配置)。scaling 時のみ正値です(詳細は ActiveCellOverlay と同様)。
  baseOffset?: number;
  // 追加(slot-props): classNames.selectionOverlay の解決済みスロット。
  slot?: GridResolvedSlot;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲より前。.ssg-selection-overlay--extra = 細い枠)。
  extra?: boolean;
};

// 追加: 選択範囲をセル本体とは独立したレイヤーで描画するコンポーネントです。
// 変更(10-D): ペイン別座標系に対応。各ペインの relative コンテナ内へ配置されます。
export function SelectionOverlay({
  rect,
  headerHeight,
  leadingWidth,
  baseOffset = 0,
  slot,
  extra = false,
}: SelectionOverlayProps) {
  if (!rect) {
    return null;
  }

  // 変更(UI CSS移行): 静的スタイル(枠 / 塗り / boxSizing / pointerEvents / zIndex)は styles.css
  //   (.ssg-selection-overlay)へ。座標 / 幅 / 高さのみインライン(動的)。
  const overlayStyle: CSSProperties = {
    position: 'absolute',
    left: leadingWidth + rect.left,
    top: headerHeight + rect.top - baseOffset,
    width: rect.width,
    height: rect.height,
  };

  return (
    <div
      className={cx('ssg-selection-overlay', extra && 'ssg-selection-overlay--extra', slot?.className)}
      style={{ ...slot?.style, ...overlayStyle }}
    />
  );
}

export default SelectionOverlay;