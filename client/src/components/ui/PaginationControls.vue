<script setup lang="ts">
// Previous / Next with "Page X of Y". Presentational: emits the requested page and leaves
// clamping and fetching to the orders store.
import { nextTick, useTemplateRef } from 'vue';

const props = defineProps<{ page: number; totalPages: number }>();
const emit = defineEmits<{ change: [page: number] }>();

const previousButton = useTemplateRef<HTMLButtonElement>('previousButton');
const nextButton = useTemplateRef<HTMLButtonElement>('nextButton');

/**
 * Reaching the first or last page disables the button that was just pressed, which would drop
 * keyboard focus to the page body. Move it to the opposite button instead.
 */
async function go(delta: -1 | 1): Promise<void> {
  emit('change', props.page + delta);
  await nextTick();
  const [pressed, other] =
    delta === 1
      ? [nextButton.value, previousButton.value]
      : [previousButton.value, nextButton.value];
  if (pressed?.disabled && other && !other.disabled) {
    other.focus();
  }
}
</script>

<template>
  <nav class="pagination" aria-label="Pagination">
    <button
      ref="previousButton"
      type="button"
      class="btn btn-small"
      :disabled="page <= 1"
      @click="go(-1)"
    >
      Previous<span class="visually-hidden"> page</span>
    </button>
    <p class="pagination__status" aria-live="polite">Page {{ page }} of {{ totalPages }}</p>
    <button
      ref="nextButton"
      type="button"
      class="btn btn-small"
      :disabled="page >= totalPages"
      @click="go(1)"
    >
      Next<span class="visually-hidden"> page</span>
    </button>
  </nav>
</template>

<style scoped>
.pagination {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.pagination__status {
  margin: 0;
  white-space: nowrap;
}
</style>
