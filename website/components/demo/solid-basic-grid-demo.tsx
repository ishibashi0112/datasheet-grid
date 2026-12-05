'use client';

// Solid のクイックスタートのデモ。Solid 版のグリッドを、この要素の中に Solid で描く(./solid/basic-grid.ts)。
// サーバーでは描かず、ブラウザで Solid の部品を読み込んでから描く(読み込むまでは同じ高さの枠だけ)。
import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/use-lang';

export function SolidBasicGridDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const lang = useLang();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let dispose: (() => void) | null = null;
    let cancelled = false;
    import('./solid/basic-grid')
      .then(({ mountSolidBasicGrid }) => {
        if (!cancelled) dispose = mountSolidBasicGrid(element, lang);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [lang]);

  if (failed) {
    return (
      <p className="text-sm text-fd-muted-foreground">
        {lang === 'en' ? 'Could not load the Solid demo.' : 'Solid 版のデモを読み込めませんでした。'}
      </p>
    );
  }
  // React はこの要素の中身に触れない(Solid が描く)
  return <div ref={ref} className="min-h-[280px]" data-framework="solid" />;
}