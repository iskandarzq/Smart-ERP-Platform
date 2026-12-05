// The status-change workflow for the table's buttons: track which orders have a request in
// flight, call the store, and announce the outcome. Kept out of OrderTable so the table only
// renders and manages focus.
import type { OrderDto, OrderStatus } from '@smart-erp/shared';
import { reactive } from 'vue';
import { asApiError, type ApiError } from '../api/http';
import { useOrdersStore } from '../stores/orders';
import { useStatusMessageStore } from '../stores/status-message';
import { ORDER_STATUS_LABELS } from '../utils/order-display';

/**
 * The server's 409 text uses raw codes ("from completed to pending"), so the two expected
 * failures get messages written for people. The store has already refetched for both.
 */
function failureMessage(error: ApiError, order: OrderDto, targetLabel: string): string {
  switch (error.code) {
    case 'INVALID_STATUS_TRANSITION':
      return `${order.productName} couldn't be marked as ${targetLabel}: its status was changed elsewhere. The list has been refreshed.`;
    case 'NOT_FOUND':
      return `${order.productName} no longer exists. The list has been refreshed.`;
    default:
      return error.message;
  }
}

export function useOrderStatusChange() {
  const ordersStore = useOrdersStore();
  const statusMessage = useStatusMessageStore();
  /** Ids of orders with a status request in flight; every button in that row is disabled. */
  const pendingIds = reactive(new Set<string>());

  function isPending(orderId: string): boolean {
    return pendingIds.has(orderId);
  }

  /** Resolves once the request and the refetch after it are done. Never rejects. */
  async function changeStatus(order: OrderDto, target: OrderStatus): Promise<void> {
    if (pendingIds.has(order.id)) {
      return;
    }
    const targetLabel = ORDER_STATUS_LABELS[target].toLowerCase();
    pendingIds.add(order.id);
    try {
      await ordersStore.updateStatus(order.id, target);
      statusMessage.showSuccess(`Marked ${order.productName} as ${targetLabel}.`);
    } catch (caught) {
      statusMessage.showError(failureMessage(asApiError(caught), order, targetLabel));
    } finally {
      pendingIds.delete(order.id);
    }
  }

  return { isPending, changeStatus };
}
