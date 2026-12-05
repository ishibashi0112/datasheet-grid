// ドキュメント以外のページ(トップ・プレイグラウンド・テーマビルダー)のうち、英語にしたもの。
// 英語にしていないページは英語の URL でも日本語の画面を出すだけなので、noindex にし、サイトマップと hreflang に入れない。
// 英語版の 3 回目(デモ・プレイグラウンド・テーマビルダー)で全部 true にする。
export const TRANSLATED_APP_PAGES = {
  home: true,
  playground: false,
  themeBuilder: false,
} as const;