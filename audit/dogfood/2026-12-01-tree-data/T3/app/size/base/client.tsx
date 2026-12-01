'use client';
import { useState } from 'react';
export function Client() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
}
