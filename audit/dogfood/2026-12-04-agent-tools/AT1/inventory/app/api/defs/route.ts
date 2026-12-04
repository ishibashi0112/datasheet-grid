// ガイド: 「定義を画面から受け取りたくないときは、サーバーで同じ列定義から createGridAgentTools({ grid: () => null, columns, … }).definitions を作ります」
import { createGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';
import { inventoryColumns, inventoryToolOptions } from '@/lib/columns';

export async function GET() {
  const { definitions } = createGridAgentTools({ grid: () => null, columns: inventoryColumns, ...inventoryToolOptions });
  return Response.json(definitions);
}
