import { generateOrders } from '@/lib/orders';
import { ordersInitialState } from '@/lib/initialState';
import { NoPartGrid } from './grid';

export default function Page() {
  return <NoPartGrid initialRows={generateOrders(5000)} initialState={ordersInitialState} />;
}
