// DB(Prisma など)が日付を Date で返す行を、先月と今月の両方そのまま渡す
import { DatesGrid, type DatedItem } from './grid';

export const dynamic = 'force-dynamic';

export default function Page() {
  const baseline: DatedItem[] = Array.from({ length: 20 }, (_, i) => ({ sku: `SKU-${i + 1}`, qty: i * 10, updatedAt: new Date(Date.UTC(2026, 10, 1 + i)) }));
  // 今月: 同じ日付の値(別の Date のインスタンス)。数量だけ 1 行変える
  const current: DatedItem[] = baseline.map((r, i) => ({ ...r, updatedAt: new Date(r.updatedAt.getTime()), qty: i === 3 ? 999 : r.qty }));
  return <DatesGrid baseline={baseline} current={current} />;
}
