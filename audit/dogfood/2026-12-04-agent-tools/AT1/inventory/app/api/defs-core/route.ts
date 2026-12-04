// core の入口から
import { createGridAgentTools } from '@ishibashi0112/spreadsheet-grid-core';
import { inventoryColumns, inventoryToolOptions } from '@/lib/columns';

export async function GET() {
  const { definitions } = createGridAgentTools({ grid: () => null, columns: inventoryColumns, ...inventoryToolOptions });
  return Response.json(definitions);
}
