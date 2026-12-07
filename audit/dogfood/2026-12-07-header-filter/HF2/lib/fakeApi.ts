import { generateOrders, type Order } from './orders';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = () => 300 + Math.floor(Math.random() * 500);

// Pretend server living in the browser: 300–800 ms latency, ~1 in 10 calls fail.
let failEvery = 10;
let calls = 0;
export function setFailEvery(n: number) {
  failEvery = n;
}

export async function fetchOrders(): Promise<Order[]> {
  await sleep(jitter());
  calls++;
  if (failEvery > 0 && calls % failEvery === 0) throw new Error('503 Service Unavailable');
  return generateOrders(5000);
}

export async function saveOrder(order: Order): Promise<Order> {
  await sleep(jitter());
  calls++;
  if (failEvery > 0 && calls % failEvery === 0) throw new Error(`Could not save ${order.orderNo} (409 Conflict)`);
  return order;
}
