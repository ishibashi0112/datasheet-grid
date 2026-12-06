import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import { preloadGridPopups } from '@ishibashi0112/spreadsheet-grid';

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 1400, height: 600 });
  await preloadGridPopups();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});
