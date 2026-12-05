<script setup lang="ts">
// The dashboard page and the one place that connects the orders store to the display components:
// it reads list state from the store and turns component events into store actions. Display
// components take props and emit events; the components that start a request (the form, the
// table's status buttons) own that request's pending state, errors and focus.
import { computed, onMounted } from 'vue';
import OrderForm from './components/orders/OrderForm.vue';
import OrderStatusFilter from './components/orders/OrderStatusFilter.vue';
import OrderTable from './components/orders/OrderTable.vue';
import PaginationControls from './components/ui/PaginationControls.vue';
import StatusMessage from './components/ui/StatusMessage.vue';
import { useOrdersStore } from './stores/orders';
import { useStatusMessageStore } from './stores/status-message';
import { ORDER_STATUS_LABELS } from './utils/order-display';

const orders = useOrdersStore();
const statusMessage = useStatusMessageStore();

/** What the table shows instead of rows when there are none. */
const placeholder = computed(() => {
  if (orders.loading) {
    return 'Loading orders…';
  }
  if (!orders.meta) {
    return 'Orders could not be loaded.';
  }
  return orders.statusFilter
    ? `No ${ORDER_STATUS_LABELS[orders.statusFilter].toLowerCase()} orders.`
    : 'No orders yet. Create one with the form above.';
});

onMounted(() => {
  void orders.fetchOrders();
});
</script>

<template>
  <a class="skip-link" href="#orders">Skip to orders</a>

  <div class="app">
    <header class="app__header">
      <h1>Production orders</h1>
    </header>

    <StatusMessage :message="statusMessage.message" />

    <main class="app__main">
      <section class="panel" aria-labelledby="new-order-heading">
        <h2 id="new-order-heading">New order</h2>
        <OrderForm />
      </section>

      <section id="orders" class="panel" aria-labelledby="orders-heading" tabindex="-1">
        <h2 id="orders-heading">Orders</h2>

        <div class="toolbar">
          <OrderStatusFilter
            :model-value="orders.statusFilter"
            @update:model-value="orders.setStatusFilter"
          />
          <PaginationControls
            :page="orders.page"
            :total-pages="orders.totalPages"
            @change="orders.setPage"
          />
        </div>

        <!-- Always rendered so a load failure is announced when it appears. -->
        <div aria-live="polite">
          <div v-if="orders.error" class="load-error">
            <p><strong>Couldn't load orders:</strong> {{ orders.error.message }}</p>
            <button type="button" class="btn btn-small" @click="orders.fetchOrders()">Retry</button>
          </div>
        </div>

        <OrderTable :orders="orders.orders" :busy="orders.loading" :placeholder="placeholder" />
      </section>
    </main>
  </div>
</template>

<style scoped>
/*
 * minmax(0, 1fr), not the default `auto` column: an auto grid column can't shrink below the
 * widest content inside it, and that includes the table's min-width even though the table sits
 * in a scroll box. The page would grow to the table's width instead of the box scrolling.
 */
.app {
  max-width: 72rem;
  margin: 0 auto;
  padding: var(--space-4);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

.app__header h1 {
  font-size: 1.5rem;
}

.app__main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

/* Keep the skip-link target outline-free: it only receives focus programmatically. */
#orders:focus {
  outline: none;
}

#orders h2 + .toolbar {
  margin-top: var(--space-3);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.load-error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  padding: var(--space-3);
  color: var(--color-danger);
  background: var(--color-danger-bg);
  border-radius: var(--radius);
}

.load-error p {
  margin: 0;
}
</style>
