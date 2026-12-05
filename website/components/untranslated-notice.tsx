// 英語の URL で、まだ日本語の画面を出しているページ(プレイグラウンド・テーマビルダー)の先頭の断り(2026-12-05 英語版)。
// 英語版の 3 回目で画面を英語にしたら外す(lib/translated-pages.ts)。
export function UntranslatedNotice({ what }: { what: string }) {
  return (
    <div className="mx-auto mt-4 w-full max-w-6xl px-6">
      <p className="rounded-lg border bg-fd-secondary px-4 py-2 text-sm text-fd-muted-foreground">
        {what} is still in Japanese while we translate it. The grid itself works the same in every language.
      </p>
    </div>
  );
}