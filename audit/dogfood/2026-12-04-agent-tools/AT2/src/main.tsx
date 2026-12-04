import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, Container, Group, MantineProvider, Title } from '@mantine/core'
import '@mantine/core/styles.css'
import '@ishibashi0112/spreadsheet-grid/style.css'
import '@ishibashi0112/spreadsheet-grid/themes/mantine.css'
import { OrdersPanel } from './OrdersPanel'

function App() {
  const [open, setOpen] = useState(true)
  return (
    <Container size="xl" py="md">
      <Group justify="space-between" mb="sm">
        <Title order={3}>Order desk</Title>
        <Button size="xs" variant="light" onClick={() => setOpen((v) => !v)} data-testid="toggle-panel">
          {open ? 'Close orders' : 'Open orders'}
        </Button>
      </Group>
      {open ? <OrdersPanel /> : null}
    </Container>
  )
}

const tree = (
  <MantineProvider defaultColorScheme="light">
    <App />
  </MantineProvider>
)
// ?strict=0 turns StrictMode off (to compare)
createRoot(document.getElementById('root')!).render(
  new URLSearchParams(window.location.search).get('strict') === '0' ? tree : <StrictMode>{tree}</StrictMode>,
)
