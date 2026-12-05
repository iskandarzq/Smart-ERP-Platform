<script setup lang="ts">
// The app's single announcement area for action results (order created, status changed, errors).
// Presentational: App passes the current message from the status-message store.
import type { StatusMessageItem } from '../../stores/status-message';

defineProps<{ message: StatusMessageItem | null }>();
</script>

<template>
  <!--
    The live region is always rendered: screen readers only announce changes inside a region that
    already existed. The paragraph is keyed by message id, so a repeated text is a new node and is
    announced again. No auto-dismiss: text that vanishes on a timer fails WCAG 2.2.1.
  -->
  <div class="status-message" role="status" aria-live="polite" aria-atomic="true">
    <p v-if="message" :key="message.id" :class="['status-message__text', `is-${message.kind}`]">
      <strong v-if="message.kind === 'error'">Error: </strong>{{ message.text }}
    </p>
  </div>
</template>

<style scoped>
.status-message {
  position: sticky;
  top: 0;
  z-index: 5;
}

.status-message__text {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border: 1px solid currentColor;
  border-left-width: 6px;
  border-radius: var(--radius);
}

.is-success {
  color: var(--color-success);
  background: var(--color-success-bg);
}

.is-error {
  color: var(--color-danger);
  background: var(--color-danger-bg);
}
</style>
