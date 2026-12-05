# website — ドキュメントサイト

SpreadsheetGrid のドキュメントサイト(Next.js 16 + Fumadocs 16 + Tailwind v4)。pnpm workspace のメンバーで、ライブラリ本体は `link:..` で参照している(デモは常にローカルの `dist` に対して動く)。

## コマンド(この Mac では vp 経由)

```sh
# 依存インストール(リポジトリルートで)
vp install

# lib のビルド(デモは dist を参照するため、lib 変更後に必要)
vp run build:lib

# 開発サーバ(website/ で)
cd website && vp exec next dev

# 本番ビルド + 起動(website/ で)
cd website && vp exec next build
cd website && vp exec next start
```

## 構成

- `content/docs/` — MDX コンテンツ(`meta.json` がサイドバー順)
- `components/demo/` — ライブデモ(`'use client'`。`components/mdx.tsx` に登録すると MDX から `<XxxDemo />` で埋め込める)
- `app/api/ssrm/` — SSRM デモ用 Route Handler(シード固定 50,000 行・ステートレス。遅延 / 失敗は body パラメータでシミュレート)
- `lib/shared.ts` — サイト名 / GitHub リポジトリ設定

## 英語版(2026-12-05)

- 日本語は今までの URL(`/docs/…`)のまま、英語は `/en` の下(`/en`・`/en/docs/…`・`/en/playground`・`/en/theme-builder`・`/en/llms.txt`)。Fumadocs の i18n(`lib/i18n.ts` の `defineI18n`。`parser: 'dot'`)で、英語のページは同じフォルダの `X.en.mdx`、サイドバーの名前は `meta.en.json`。英語のページが無いときは日本語のページに「まだ英語になっていません」の案内を付けて出し、`noindex` にする。
- ルートは 2 つの木に分けている: `app/(ja)/…`(接頭辞なし)と `app/en/…`。それぞれがルートのレイアウト(`<html lang>`)を持つ。ページの中身は `components/pages/` で共有する。`app/[lang]` + proxy の書き換えで作ると本番で日本語のドキュメントのページがハイドレーションのエラー(React #418)になったため。`proxy.ts` は Markdown(`.md` / `Accept: text/markdown`)を `/llms.mdx/<lang>/docs/…/content.md` へ書き換えるだけ。
- 言語は自動では切り替えない(Accept-Language での転送はしない)。hreflang(ja / en / x-default)とサイトマップの alternates で検索エンジンに知らせ、日本語でないブラウザには日本語のページの上に閉じられる英語版の案内を出す。ヘッダーに言語の切り替え。
- デモの中の言葉は `lib/demo-text.ts` の `tr(lang, text)`、言語は `lib/use-lang.ts` の `useLang()`。リンクは `lib/i18n.ts` の `withLang` で言語の接頭辞を付ける。
- 英語の URL で出すページの中のリンクは `components/localized-link.tsx` が `/en` を付ける。ただし `#` の後ろが日本語のリンク(英語の無いページから英語にしたページの節へ)は、その見出しが日本語のページにしか無いので日本語の URL のまま。英語の無いページの「Markdown version」のリンクも日本語の `.md`。
- **ページを足す・直すときは日本語と英語の両方を書く**(同じ PR で)。`packages/react/src/websiteEnglish.test.ts` が、英語のページの無い日本語のページ(`UNTRANSLATED` の一覧を除く)・`meta.en.json` の過不足・英語のページから日本語のページへのリンクを検出する。
- API リファレンスの英語のページ(`content/docs/api/*.en.mdx`)は `packages/react/API_REFERENCE.en.md`(日本語版を行ごとに訳したもの)から `pnpm run docs:api` で生成する。日本語版を直したら英語版の同じ行も直す(`apiReferenceEnglish.test.ts` が行の数・見出し・表・コードの位置を比べる)。

## 注意

- ルートの eslint / tsc -b / vitest の対象外(website 内は `next build` が型チェックを兼ねる)。
- コンテンツページ追加後に該当ページだけ 404 になる場合はビルドキャッシュ起因。`rm -rf .next` してから `next build` する(2026-07-18 に grouping ページで発生)。
- API リファレンス(`content/docs/api/`)は `packages/react/API_REFERENCE.md`(英語は `API_REFERENCE.en.md`)から `pnpm run docs:api` で生成する(手で編集しない。2026-11-15 から)。
- Vercel デプロイ: Root Directory を `website` に設定。install / build コマンドは `website/vercel.json` で固定済み(ダッシュボードの Build Command 上書きは不要。vercel.json が優先される)。
  - **`devEngines` は root package.json から削除済み(2026-07-18)**。pnpm 11 は devEngines があると lockfile の先頭へ `packageManagerDependencies` ドキュメントを追記して複数ドキュメント YAML になり、**Vercel CLI がこれを解釈できずデプロイが失敗する**ため。pnpm のピンは `packageManager` フィールド + vercel.json の `npx pnpm@11.12.0` で維持(3 者は揃えること)。devEngines を復活させると lockfile が複数ドキュメントに戻るので注意。
  - Vercel は CI モードで frozen-lockfile 既定。ロックファイル同期は `vp install --frozen-lockfile` でローカル検証できる。
  - Web Analytics(2026-12-01): Vercel のプロジェクトで有効にし、`@vercel/analytics` の `<Analytics />` を `components/site-provider.tsx` で全ページに入れている。デザインシステムのデモの iframe の中身(`/ds-frame/*`)では入れない(タブを替えるたびに iframe のページが別の閲覧に数えられるため)。スクリプトは本番のビルドで `/_vercel/insights/script.js` を読む(Vercel 以外の `next start` では 404 になるだけ)。