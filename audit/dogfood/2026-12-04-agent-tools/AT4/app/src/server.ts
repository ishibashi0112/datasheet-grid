// 擬似サーバー(ブラウザの中)。送られた中身を記録するだけ。
export type SavePayload = { id: unknown; row: unknown; columns: readonly string[] }[]

export const savedPayloads: SavePayload[] = []

export async function saveToServer(payload: SavePayload): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 200))
  savedPayloads.push(JSON.parse(JSON.stringify(payload)))
}
