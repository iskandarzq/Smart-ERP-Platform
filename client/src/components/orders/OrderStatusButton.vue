<script setup lang="ts">
// Status actions for one order: one button per transition allowed from its current status.
// The rules come from shared/ (ORDER_STATUS_TRANSITIONS), the same map the server enforces, so
// the UI can never offer a move the API would reject. Emits the chosen status; the request
// itself is handled by the parent (OrderTable via useOrderStatusChange).
import { ORDER_STATUS_TRANSITIONS, type OrderDto, type OrderStatus } from '@smart-erp/shared';
import { computed } from 'vue';
import { ORDER_STATUS_LABELS } from '../../utils/order-display';

const props = defineProps<{
  order: OrderDto;
  /** True while this order has a status request in flight: disables every button in the row. */
  disabled: boolean;
}>();
const emit = defineEmits<{ change: [target: OrderStatus] }>();

const targets = computed(() => ORDER_STATUS_TRANSITIONS[props.order.status]);

/**
 * The visible text (the target label) is contained in the accessible name, as WCAG 2.5.3 Label in
 * Name requires, so a speech-input user can say "click Completed".
 */
function ariaLabel(target: OrderStatus): string {
  return `Mark ${props.order.productName} as ${ORDER_STATUS_LABELS[target].toLowerCase()}`;
}
</script>

<template>
  <div v-if="targets.length > 0" class="status-actions">
    <button
      v-for="target in targets"
      :key="target"
      type="button"
      class="btn btn-small"
      :disabled="disabled"
      :aria-label="ariaLabel(target)"
      @click="emit('change', target)"
    >
      <span aria-hidden="true">→</span> {{ ORDER_STATUS_LABELS[target] }}
    </button>
  </div>
  <p v-else class="no-actions">
    <span aria-hidden="true">—</span>
    <span class="visually-hidden">No status changes available</span>
  </p>
</template>

<style scoped>
.status-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.no-actions {
  margin: 0;
  color: var(--color-text-muted);
}
</style>
