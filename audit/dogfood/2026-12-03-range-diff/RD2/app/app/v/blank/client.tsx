'use client';
import { useState } from 'react';
export function Blank() {
  const [n, setN] = useState(0);
  return <button type="button" className="ssg-root" onClick={() => setN(n + 1)}>clicked {n}</button>;
}
