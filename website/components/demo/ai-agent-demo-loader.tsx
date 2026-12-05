'use client';

// 追加(1.14.0): AI エージェントの道具のデモは入口 /ai(全部入りとは別のファイル)を読み込むので、ほかのページの JS に
//   入らないよう遅延読み込みにする。
import dynamic from 'next/dynamic';
import { DemoLoading } from './demo-loading';

const AiAgentDemo = dynamic(() => import('./ai-agent-demo').then((m) => m.AiAgentDemo), {
  ssr: false,
  loading: () => <DemoLoading />,
});

export function AiAgentDemoLoader() {
  return <AiAgentDemo />;
}