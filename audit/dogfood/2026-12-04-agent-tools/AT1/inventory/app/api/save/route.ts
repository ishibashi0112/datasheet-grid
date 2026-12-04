// 擬似サーバー: 届いた変更を覚えておく(点検で GET して中身を確かめる)
const received: unknown[] = [];

export async function POST(req: Request) {
  const body = await req.json();
  received.push(body);
  await new Promise((resolve) => setTimeout(resolve, 300));
  return Response.json({ ok: true });
}

export async function GET() {
  return Response.json(received);
}
