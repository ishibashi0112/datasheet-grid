import { generateOrders } from '@/lib/orders';
import { ordersInitialState } from '@/lib/initialState';
import type { ColumnFilterValue } from '@ishibashi0112/spreadsheet-grid/lite';
import { OrdersGrid } from './orders-grid';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const orders = generateOrders(5000); // pretend this came from the database
  const columnFilters: Record<string, ColumnFilterValue> = { ...ordersInitialState.filters!.columnFilters };
  // ?order=SO-12 -> "Order no. contains SO-12"; ?orderOr=SO-149 adds an OR "starts with"
  if (typeof sp.order === 'string' && sp.order) {
    columnFilters.orderNo =
      typeof sp.orderOr === 'string' && sp.orderOr
        ? { kind: 'text', value: sp.order, second: { join: 'or', condition: { mode: 'startsWith', value: sp.orderOr } } }
        : { kind: 'text', value: sp.order };
  }
  const initialState = { ...ordersInitialState, filters: { globalText: '', columnFilters } };
  return <OrdersGrid initialRows={orders} initialState={initialState} pinAmount={sp.pin === 'amount'} />;
}
