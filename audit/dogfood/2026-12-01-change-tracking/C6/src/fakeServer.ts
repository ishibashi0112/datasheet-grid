// ブラウザ内の擬似サーバー。保存は 500〜1,500ms 待ち、failRate の割合で失敗する。

export type SavePayload = { id: string | number; values: Record<string, unknown> }[]

export type ServerOptions = { failRate: number; forceFail: boolean }

export const serverOptions: ServerOptions = { failRate: 0.15, forceFail: false }

export const serverLog: { at: number; rows: number; cells: number; ok: boolean; bytes: number }[] = []

export function saveChanges(payload: SavePayload): Promise<{ saved: number }> {
  // ネットワークへ送る形にする(JSON にする時間も保存の手間に入る)
  const body = JSON.stringify(payload)
  const cells = payload.reduce((n, p) => n + Object.keys(p.values).length, 0)
  const delay = 500 + Math.random() * 1000
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const fail = serverOptions.forceFail || Math.random() < serverOptions.failRate
      serverLog.push({ at: Date.now(), rows: payload.length, cells, ok: !fail, bytes: body.length })
      if (fail) reject(new Error('サーバーエラー(503): しばらくしてからもう一度保存してください'))
      else resolve({ saved: payload.length })
    }, delay)
  })
}
