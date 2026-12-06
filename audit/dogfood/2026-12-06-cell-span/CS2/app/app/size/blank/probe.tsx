'use client';
import { useState } from 'react';
export function Probe() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>blank {n}</button>;
}
