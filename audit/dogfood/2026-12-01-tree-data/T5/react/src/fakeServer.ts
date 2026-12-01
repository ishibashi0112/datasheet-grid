// ブラウザの中の擬似サーバー。遅延と失敗を入れる(?fail=0 で失敗しない)
const failRate = Number(new URLSearchParams(location.search).get('fail') ?? '0.2')

export type SaveItem = { id: string; columnKeys: string[]; row: unknown }

let saved = 0
export async function saveBomLines(items: SaveItem[]): Promise<{ saved: number }> {
  await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500))
  if (Math.random() < failRate) throw new Error('サーバーが混み合っています(503)')
  saved += items.length
  return { saved }
}
