// ドキュメント以外のページ(トップ・プレイグラウンド・テーマビルダー)のうち、英語にしたもの。
// 英語にしていないページは英語の URL でも日本語の画面を出すだけなので、noindex にし、サイトマップと hreflang に入れない。
// 2026-12-05 にプレイグラウンドとテーマビルダーも英語にした(全部 true)。
export const TRANSLATED_APP_PAGES = {
  home: true,
  playground: true,
  themeBuilder: true,
} as const;