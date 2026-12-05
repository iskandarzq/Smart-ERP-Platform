<script setup lang="ts">
// Labelled status <select>. `undefined` means "all statuses". Used with v-model; the parent
// decides what a change does (the store resets to page 1 and refetches).
import { ORDER_STATUSES, type OrderStatus } from '@smart-erp/shared';
import { computed, useId } from 'vue';
import { ORDER_STATUS_LABELS } from '../../utils/order-display';

const model = defineModel<OrderStatus | undefined>({ required: true });
const selectId = useId();

/** A <select> works with strings, so "all statuses" is '' here and `undefined` outside. */
const selected = computed<OrderStatus | ''>({
  get: () => model.value ?? '',
  set: (value) => {
    model.value = value === '' ? undefined : value;
  },
});
</script>

<template>
  <div class="status-filter">
    <label :for="selectId">Filter by status</label>
    <select :id="selectId" v-model="selected">
      <option value="">All statuses</option>
      <option v-for="status in ORDER_STATUSES" :key="status" :value="status">
        {{ ORDER_STATUS_LABELS[status] }}
      </option>
    </select>
  </div>
</template>

<style scoped>
.status-filter {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
</style>
