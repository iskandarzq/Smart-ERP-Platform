// Orders state for the dashboard: the current page of orders, its pagination metadata and the
// list query (page, limit, status filter). Components read state from here and change it only
// through these actions, which call orders.api; nothing in the UI calls the API directly.
import {
  PAGE_LIMIT_DEFAULT,
  type CreateOrderInput,
  type OrderDto,
  type OrderSortField,
  type OrderStatus,
  type PaginationMeta,
} from '@smart-erp/shared';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { ApiError, asApiError } from '../api/http';
import * as ordersApi from '../api/orders.api';

/**
 * Sent explicitly rather than relying on the server's default, so the table caption
 * ("sorted by due date, earliest first") stays true even if that default changes.
 */
const LIST_SORT: OrderSortField = 'dueDate';

/** 409: the order's status changed under us. 404: it no longer exists. Either way the row is stale. */
function isStaleRowError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 409);
}

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<OrderDto[]>([]);
  const meta = ref<PaginationMeta | null>(null);
  const loading = ref(false);
  /** The last list-load failure. Mutation errors go back to the caller instead (see below). */
  const error = ref<ApiError | null>(null);

  // The list query. Writable refs (Pinia state must be), but change them through setPage and
  // setStatusFilter, which keep page in range and refetch.
  const page = ref(1);
  const limit = ref(PAGE_LIMIT_DEFAULT);
  const statusFilter = ref<OrderStatus | undefined>(undefined);

  /** At least 1, so "page 1 of 1" shows even when there are no orders. */
  const totalPages = computed(() =>
    meta.value ? Math.max(1, Math.ceil(meta.value.total / meta.value.limit)) : 1,
  );

  /**
   * Only the newest fetch may touch state. A plain closure variable, not state: it's bookkeeping
   * that the UI never reads, so it shouldn't be reactive.
   */
  let latestRequestId = 0;

  /**
   * Loads the current page. Never rejects: failures land in `error`. The previous rows stay
   * visible while loading and after a failure, so the table doesn't flash empty.
   */
  async function fetchOrders(): Promise<void> {
    const requestId = ++latestRequestId;
    loading.value = true;
    try {
      const result = await ordersApi.listOrders({
        page: page.value,
        limit: limit.value,
        status: statusFilter.value,
        sort: LIST_SORT,
      });
      if (requestId !== latestRequestId) {
        return; // A newer request was started; its result wins.
      }
      orders.value = result.data;
      meta.value = result.meta;
      error.value = null;

      // The current page can fall past the end when rows leave it (e.g. the last pending order
      // on the last page is moved to in_progress while filtering by pending). Step back to the
      // new last page instead of showing an empty page.
      if (page.value > totalPages.value) {
        page.value = totalPages.value;
        await fetchOrders();
      }
    } catch (caught) {
      if (requestId === latestRequestId) {
        error.value = asApiError(caught);
      }
    } finally {
      // In `finally` so an unexpected throw can't leave loading stuck on true. Guarded so a stale
      // request finishing can't clear the flag while a newer one is still in flight.
      if (requestId === latestRequestId) {
        loading.value = false;
      }
    }
  }

  /** Clamps to 1…totalPages. Does nothing if the page doesn't change (e.g. "Next" on the last page). */
  async function setPage(next: number): Promise<void> {
    if (!Number.isFinite(next)) {
      return;
    }
    const clamped = Math.min(Math.max(Math.trunc(next), 1), totalPages.value);
    if (clamped === page.value) {
      return;
    }
    page.value = clamped;
    await fetchOrders();
  }

  /** `undefined` shows all statuses. A new filter always starts from page 1. */
  async function setStatusFilter(status: OrderStatus | undefined): Promise<void> {
    if (status === statusFilter.value) {
      return;
    }
    statusFilter.value = status;
    page.value = 1;
    await fetchOrders();
  }

  /**
   * Creates the order, then reloads the current page from the server rather than inserting the
   * row locally: sort position, filter match, total and priority score are all server rules.
   * Rejects with the ApiError so the form can show field-level details.
   */
  async function createOrder(input: CreateOrderInput): Promise<OrderDto> {
    const created = await ordersApi.createOrder(input);
    await fetchOrders();
    return created;
  }

  /**
   * Changes the status, then reloads the current page. On a 404/409 the row on screen is stale,
   * so the page is reloaded before the error is rethrown for the caller to display.
   */
  async function updateStatus(id: string, status: OrderStatus): Promise<OrderDto> {
    let updated: OrderDto;
    try {
      updated = await ordersApi.updateOrderStatus(id, status);
    } catch (caught) {
      if (isStaleRowError(caught)) {
        await fetchOrders();
      }
      throw caught;
    }
    await fetchOrders();
    return updated;
  }

  return {
    orders,
    meta,
    loading,
    error,
    page,
    limit,
    statusFilter,
    totalPages,
    fetchOrders,
    setPage,
    setStatusFilter,
    createOrder,
    updateStatus,
  };
});
