import { NextResponse, type NextRequest } from 'next/server';
import { addTask, deleteTasks, getTasks, moveTask, resetStore, updateTasks } from '@/lib/server-store';
import type { Task } from '@/lib/types';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function simulate(req: NextRequest) {
  const delay = Number(req.headers.get('x-delay') ?? 300 + Math.random() * 500);
  await sleep(delay);
  const failRate = Number(req.headers.get('x-fail-rate') ?? 0);
  if (Math.random() < failRate) {
    return NextResponse.json({ error: 'Server is busy. Please try again.' }, { status: 503 });
  }
  return null;
}

export async function GET() {
  return NextResponse.json({ tasks: getTasks() });
}

export async function PATCH(req: NextRequest) {
  const fail = await simulate(req);
  if (fail) return fail;
  const body = (await req.json()) as { rows: Task[] };
  const saved = updateTasks(body.rows);
  return NextResponse.json({ rows: saved });
}

export async function POST(req: NextRequest) {
  const fail = await simulate(req);
  if (fail) return fail;
  const body = (await req.json()) as Omit<Task, 'id' | 'code'>;
  const task = addTask(body);
  return NextResponse.json({ task });
}

export async function DELETE(req: NextRequest) {
  const fail = await simulate(req);
  if (fail) return fail;
  if (req.nextUrl.searchParams.get('reset') === '1') {
    resetStore();
    return NextResponse.json({ ok: true });
  }
  const ids = req.nextUrl.searchParams.getAll('id');
  const removed = deleteTasks(ids);
  return NextResponse.json({ removed });
}

export async function PUT(req: NextRequest) {
  const fail = await simulate(req);
  if (fail) return fail;
  const body = (await req.json()) as { id: string; parentId: string | null };
  const moved = moveTask(body.id, body.parentId);
  if (!moved) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ task: moved });
}
