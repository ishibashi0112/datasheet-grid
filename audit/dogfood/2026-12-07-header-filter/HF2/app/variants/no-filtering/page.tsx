import { generateOrders } from '@/lib/orders';
import { ordersInitialState } from '@/lib/initialState';
import { NoFilteringGrid } from './grid';

export default function Page() {
  return <NoFilteringGrid initialRows={generateOrders(5000)} initialState={ordersInitialState} />;
}
