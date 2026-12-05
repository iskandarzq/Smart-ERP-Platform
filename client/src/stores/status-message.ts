// The one success/error message shown in the app's live region (StatusMessage.vue). A store rather
// than emitted events because the components that report results sit at different depths (the
// form, and status buttons inside the table). The orders store never calls this: it stays
// data-only, and the component that started an action decides what to announce.
import { defineStore } from 'pinia';
import { ref } from 'vue';

export type StatusMessageKind = 'success' | 'error';

export interface StatusMessageItem {
  /** Changes on every message, so the same text shown twice is still announced again. */
  id: number;
  kind: StatusMessageKind;
  text: string;
}

export const useStatusMessageStore = defineStore('statusMessage', () => {
  const message = ref<StatusMessageItem | null>(null);
  let nextId = 0;

  function show(kind: StatusMessageKind, text: string): void {
    message.value = { id: ++nextId, kind, text };
  }

  function showSuccess(text: string): void {
    show('success', text);
  }

  function showError(text: string): void {
    show('error', text);
  }

  return { message, showSuccess, showError };
});
