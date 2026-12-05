'use client';

// /lite のデモは全部入りとは別のビルド(`/lite`)を読み込むので、ほかのページの JS に入らないよう遅延読み込みにする。
import dynamic from 'next/dynamic';
import { DemoLoading } from './demo-loading';

const LiteDemo = dynamic(() => import('./lite-demo').then((m) => m.LiteDemo), {
  ssr: false,
  loading: () => <DemoLoading />,
});

export function LiteDemoLoader() {
  return <LiteDemo />;
}