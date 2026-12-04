// UI SDK のエージェントの橋渡し(ドキュメントの Guide のとおり、描く前に作る)。
import { agentTools, createAgent, registerTools } from '@ui-sdk/react/agent'

const agent = createAgent()

Object.assign(window, { agent })

// WebMCP へ snapshot / query / act を登録する(印の付いた操作は人に任せる)。
const unregister = registerTools(agent, {
  allow: (step) => !step.confirm,
})

if (import.meta.hot) {
  import.meta.hot.dispose(unregister)
}

export { agent, agentTools }