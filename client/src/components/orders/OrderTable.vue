<script setup lang="ts">
// The orders table. It renders the rows it is given, and wires each row's status buttons to the
// status-change workflow, restoring keyboard focus afterwards. It never fetches the list itself.
import type { OrderDto, OrderStatus } from '@smart-erp/shared';
import { nextTick, useId, useTemplateRef } from 'vue';
import { useOrderStatusChange } from '../../composables/useOrderStatusChange';
import { formatDueDate, formatQuantity, ORDER_STATUS_LABELS } from '../../utils/order-display';
import OrderStatusButton from './OrderStatusButton.vue';

defineProps<{
  orders: readonly OrderDto[];
  /** A request for the list is in flight. Existing rows stay visible, marked busy. */
  busy: boolean;
  /** Shown in place of rows when there are none (loading, empty, or failed). */
  placeholder: string;
}>();

const COLUMN_COUNT = 6;

const captionId = useId();
const region = useTemplateRef<HTMLDivElement>('region');
const { isPending, changeStatus } = useOrderStatusChange();

/**
 * A status change often removes the button that was pressed (completed has none; in_progress →
 * pending swaps them), and disabling it while pending already drops focus to <body>. Put focus
 * back on the row's first button, or on the table region if the row has none or left the page.
 * Only when focus was actually lost, so it never pulls focus from where the user has moved since.
 */
function restoreFocus(orderId: string): void {
  const active = document.activeElement;
  if (active !== null && active !== document.body) {
    return;
  }
  const row = region.value?.querySelector(`tr[data-order-id="${orderId}"]`);
  const target = row?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? region.value;
  target?.focus();
}

async function onStatusChange(order: OrderDto, target: OrderStatus): Promise<void> {
  await changeStatus(order, target);
  await nextTick();
  restoreFocus(order.id);
}
</script>

<template>
  <!--
    Narrow screens scroll the table sideways inside this region instead of reflowing it, so the
    row/column header relationships survive at every width. tabindex="0" lets keyboard users
    scroll it; role + label give the stop a name.
  -->
  <div ref="region" class="table-scroll" role="region" :aria-labelledby="captionId" tabindex="0">
    <table class="order-table" :aria-busy="busy">
      <caption :id="captionId">
        Production orders, sorted by due date (earliest first)
      </caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col" class="num">Quantity</th>
          <th scope="col">Due date</th>
          <th scope="col">Status</th>
          <th scope="col" class="num">Priority score <span class="unit">(0–100)</span></th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.id" :data-order-id="order.id">
          <th scope="row">{{ order.productName }}</th>
          <td class="num">{{ formatQuantity(order.quantity) }}</td>
          <td>
            <time :datetime="order.dueDate">{{ formatDueDate(order.dueDate) }}</time>
          </td>
          <td>
            <span :class="['badge', `badge--${order.status}`]">
              {{ ORDER_STATUS_LABELS[order.status] }}
            </span>
          </td>
          <td class="num">{{ order.priorityScore }}</td>
          <td>
            <OrderStatusButton
              :order="order"
              :disabled="isPending(order.id)"
              @change="onStatusChange(order, $event)"
            />
          </td>
        </tr>
        <tr v-if="orders.length === 0">
          <td :colspan="COLUMN_COUNT" class="placeholder">{{ placeholder }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.table-scroll {
  /*
   * Positioned so absolutely positioned descendants (the .visually-hidden texts in the Actions
   * column) are placed and clipped inside this box. Otherwise they're positioned against the page,
   * escape the scroll clipping, and widen the whole page on narrow screens.
   */
  position: relative;
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.order-table {
  width: 100%;
  /* Below this the table scrolls inside .table-scroll rather than squeezing columns. */
  min-width: 44rem;
  border-collapse: collapse;
}

.order-table[aria-busy='true'] tbody {
  opacity: 0.6;
}

caption {
  padding: var(--space-2) var(--space-3);
  text-align: left;
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

th,
td {
  padding: var(--space-2) var(--space-3);
  text-align: left;
  vertical-align: middle;
  border-top: 1px solid var(--color-border);
}

thead th {
  font-size: 0.875rem;
  background: var(--color-bg);
}

tbody th {
  font-weight: 600;
}

.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.unit {
  font-weight: 400;
  color: var(--color-text-muted);
}

.placeholder {
  padding: var(--space-6) var(--space-3);
  text-align: center;
  color: var(--color-text-muted);
}

.badge {
  display: inline-block;
  padding: 0 var(--space-2);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  border: 1px solid currentColor;
  border-radius: 999px;
}

.badge--pending {
  color: #8a4b00;
  background: #fff4e0;
}

.badge--in_progress {
  color: var(--color-primary);
  background: #eef2ff;
}

.badge--completed {
  color: var(--color-success);
  background: var(--color-success-bg);
}
</style>
