// Orders endpoints as typed functions: the single place that knows the URLs and the request and
// response types. No state and no Vue, so the store (or a test) can call these directly.
import type {
  CreateOrderInput,
  ListOrdersQuery,
  OrderDto,
  OrderStatus,
  PaginatedResponse,
  UpdateOrderStatusInput,
} from '@smart-erp/shared';
import { request } from './http';

const ORDERS_PATH = '/orders';

/** Every field is optional: the server applies the defaults (page 1, limit 20, sort dueDate). */
export function listOrders(
  params: Partial<ListOrdersQuery> = {},
): Promise<PaginatedResponse<OrderDto>> {
  const { page, limit, status, sort } = params;
  return request(ORDERS_PATH, { query: { page, limit, status, sort } });
}

export function createOrder(input: CreateOrderInput): Promise<OrderDto> {
  return request(ORDERS_PATH, { method: 'POST', body: input });
}

export function updateOrderStatus(id: string, status: OrderStatus): Promise<OrderDto> {
  const body: UpdateOrderStatusInput = { status };
  return request(`${ORDERS_PATH}/${encodeURIComponent(id)}`, { method: 'PATCH', body });
}
