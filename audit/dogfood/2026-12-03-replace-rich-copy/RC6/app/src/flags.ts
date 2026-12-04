// ?plain=1 で 1.12.0 の新しい項目を外す(比べるとき用)
export const PLAIN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('plain')

export const findProps = PLAIN ? { find: true as const } : { find: { replace: true } }
export const copyProps = PLAIN ? {} : { copyFormat: 'rich' as const, copyHeaders: true }
