import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { preloadGridPopups } from '@ishibashi0112/spreadsheet-grid'
import { afterEach, beforeAll } from 'vitest'
import { cleanup } from '@testing-library/react'

beforeAll(async () => {
  installJsdomLayoutStubs()
  await preloadGridPopups()
})
afterEach(() => cleanup())
