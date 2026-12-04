import solid from '@solidjs/vite-plugin'
import { defineConfig, type Connect, type Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

// 点検用: SDK の宛先を同じサーバーの擬似 AI へ向ける
process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:5683/mock/anthropic'
process.env.ANTHROPIC_API_KEY = 'sk-ant-mock'
process.env.OPENAI_BASE_URL = 'http://127.0.0.1:5683/mock/openai/v1'
process.env.OPENAI_API_KEY = 'sk-mock'

type Handler = (req: Request) => Promise<Response>

function apiPlugin(): Plugin {
  const routes = async (): Promise<Record<string, Handler>> => {
    const [claude, openai, mock] = await Promise.all([import('./server/claudeRoute'), import('./server/openaiRoute'), import('./server/mockAi')])
    return {
      '/api/agent/claude': claude.POST,
      '/api/agent/openai': openai.POST,
      '/api/save': mock.mockSave,
      '/mock/anthropic/v1/messages': mock.mockClaude,
      '/mock/openai/v1/responses': mock.mockOpenAI,
    }
  }
  let table: Promise<Record<string, Handler>> | undefined
  const middleware: Connect.NextHandleFunction = (req: IncomingMessage, res: ServerResponse, next) => {
    const path = (req.url ?? '').split('?')[0]!
    void (async () => {
      table ??= routes()
      const handler = (await table)[path]
      if (!handler || req.method !== 'POST') return next()
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const request = new Request(`http://localhost${req.url}`, {
        method: 'POST',
        headers: req.headers as Record<string, string>,
        body: Buffer.concat(chunks),
      })
      try {
        const response = await handler(request)
        res.statusCode = response.status
        response.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await response.arrayBuffer()))
      } catch (error) {
        console.error('[api]', path, error)
        res.statusCode = 500
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ error: String(error) }))
      }
    })()
  }
  return {
    name: 'at3-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig({
  plugins: [solid(), apiPlugin()],
  server: { port: 5683, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5683, strictPort: true, host: '127.0.0.1' },
})