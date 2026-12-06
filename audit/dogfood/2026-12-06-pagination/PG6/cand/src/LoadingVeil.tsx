// 1.14.0 までの自前の「読み込み中」の幕(グリッドの上に重ねる)
export function LoadingVeil({ show, text = '読み込み中…' }: { show: boolean; text?: string }) {
  if (!show) return null;
  return (
    <div className="veil" role="status" aria-live="polite">
      <div className="veil-box">
        <span className="spinner" aria-hidden />
        {text}
      </div>
    </div>
  );
}
