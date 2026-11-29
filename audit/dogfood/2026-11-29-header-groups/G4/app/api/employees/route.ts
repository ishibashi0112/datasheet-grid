import { NextResponse } from 'next/server';
import { getEmployees } from '@/lib/employees';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const delay = Number(url.searchParams.get('delay') ?? '200');
  if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  return NextResponse.json({ rows: getEmployees(), fetchedAt: new Date().toISOString() });
}
