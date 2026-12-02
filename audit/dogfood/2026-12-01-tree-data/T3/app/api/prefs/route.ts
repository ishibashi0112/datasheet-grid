import { NextResponse, type NextRequest } from 'next/server';
import { getPrefs, setPrefs } from '@/lib/server-store';

export async function GET() {
  return NextResponse.json(getPrefs());
}

export async function PUT(req: NextRequest) {
  const body = (await req.json()) as { closedTreeRows?: string[] };
  setPrefs({ closedTreeRows: body.closedTreeRows });
  return NextResponse.json({ ok: true });
}
