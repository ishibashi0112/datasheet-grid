import Link from 'next/link';

export default function Home() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        { title: '在籍社員', value: '5,000 人' },
        { title: '今月の平均残業', value: '30.1 時間' },
        { title: '有休の取得率', value: '62%' },
      ].map((card) => (
        <div key={card.title} className="rounded-xl border bg-card p-4 text-card-foreground shadow-sm">
          <div className="text-sm text-muted-foreground">{card.title}</div>
          <div className="mt-1 text-2xl font-semibold">{card.value}</div>
        </div>
      ))}
      <Link href="/employees" className="text-sm underline">
        社員一覧へ
      </Link>
    </div>
  );
}
