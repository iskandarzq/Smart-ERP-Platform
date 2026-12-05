<script setup lang="ts">
// Create-order form. Validates with the same shared schema and past-date rule the server uses, so
// most mistakes are caught before a request is sent; anything the server still rejects comes back
// as field details and is shown in exactly the same places.
import {
  createOrderSchema,
  DUE_DATE_PAST_MESSAGE,
  isDueDateInPast,
  PRODUCT_NAME_MAX_LENGTH,
  QUANTITY_MAX,
  toIsoDate,
  type CreateOrderInput,
} from '@smart-erp/shared';
import { nextTick, reactive, ref, useId, useTemplateRef } from 'vue';
import { asApiError } from '../../api/http';
import { useOrdersStore } from '../../stores/orders';
import { useStatusMessageStore } from '../../stores/status-message';
import { toFieldErrors, zodIssuesToDetails, type FieldErrors } from '../../utils/field-errors';
import { formatDueDate, formatQuantity } from '../../utils/order-display';

const FIELDS = ['productName', 'quantity', 'dueDate'] as const;
type Field = (typeof FIELDS)[number];

interface FormValues {
  productName: string;
  /** A number input reports '' when empty or unparseable; v-model.number passes '' through. */
  quantity: number | '';
  dueDate: string;
}

/**
 * Inputs whose browser value is '' both when empty and when holding text the browser can't parse
 * (badInput). The schema would only say "must be a number" / "valid date in YYYY-MM-DD format",
 * which reads badly for an empty field, so these readable messages replace it. Client-only: the
 * server never receives '', because the form stops it here.
 */
const BLANK_MESSAGES = {
  quantity: { empty: 'Quantity is required', badInput: 'Enter a whole number' },
  dueDate: { empty: 'Due date is required', badInput: 'Enter a complete date' },
} as const satisfies Partial<Record<Field, { empty: string; badInput: string }>>;
type BlankCheckedField = keyof typeof BLANK_MESSAGES;

const ordersStore = useOrdersStore();
const statusMessage = useStatusMessageStore();

const emptyValues = (): FormValues => ({ productName: '', quantity: '', dueDate: '' });
const values = reactive<FormValues>(emptyValues());
const errors = ref<FieldErrors<Field>>({});
const submitting = ref(false);

/** The UTC date the server checks against. Refreshed on focus in case the page stays open past midnight UTC. */
const today = ref(toIsoDate(new Date()));

const baseId = useId();
const ids = {
  productName: { input: `${baseId}-product`, error: `${baseId}-product-error`, hint: undefined },
  quantity: {
    input: `${baseId}-quantity`,
    error: `${baseId}-quantity-error`,
    hint: `${baseId}-quantity-hint`,
  },
  dueDate: {
    input: `${baseId}-due`,
    error: `${baseId}-due-error`,
    hint: `${baseId}-due-hint`,
  },
} as const satisfies Record<Field, { input: string; error: string; hint: string | undefined }>;

const inputs: Record<Field, Readonly<{ value: HTMLInputElement | null }>> = {
  productName: useTemplateRef<HTMLInputElement>('productNameInput'),
  quantity: useTemplateRef<HTMLInputElement>('quantityInput'),
  dueDate: useTemplateRef<HTMLInputElement>('dueDateInput'),
};
const submitButton = useTemplateRef<HTMLButtonElement>('submitButton');

function describedBy(field: Field): string | undefined {
  const parts = [ids[field].hint, errors.value[field] ? ids[field].error : undefined];
  const joined = parts.filter(Boolean).join(' ');
  return joined || undefined;
}

function clearError(field: Field): void {
  if (errors.value[field]) {
    errors.value = { ...errors.value, [field]: undefined };
  }
}

type ValidationResult =
  { ok: true; input: CreateOrderInput } | { ok: false; fieldErrors: FieldErrors<Field> };

/** Every check runs, so all problems show at once (e.g. quantity -5 and a past date together). */
function validate(): ValidationResult {
  const parsed = createOrderSchema.safeParse({ ...values });
  const fieldErrors: FieldErrors<Field> = parsed.success
    ? {}
    : toFieldErrors(zodIssuesToDetails(parsed.error), FIELDS).fieldErrors;

  // Only meaningful once the date itself is valid; the schema has already reported otherwise.
  if (
    !fieldErrors.dueDate &&
    values.dueDate !== '' &&
    isDueDateInPast(values.dueDate, new Date())
  ) {
    fieldErrors.dueDate = DUE_DATE_PAST_MESSAGE;
  }

  for (const field of Object.keys(BLANK_MESSAGES) as BlankCheckedField[]) {
    if (values[field] === '') {
      const badInput = inputs[field].value?.validity.badInput ?? false;
      fieldErrors[field] = BLANK_MESSAGES[field][badInput ? 'badInput' : 'empty'];
    }
  }

  if (parsed.success && Object.keys(fieldErrors).length === 0) {
    return { ok: true, input: parsed.data };
  }
  return { ok: false, fieldErrors };
}

function firstInvalidInput(): HTMLInputElement | null {
  const field = FIELDS.find((name) => errors.value[name]);
  return field ? inputs[field].value : null;
}

async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  const result = validate();
  if (!result.ok) {
    errors.value = result.fieldErrors;
    await nextTick();
    firstInvalidInput()?.focus();
    return;
  }

  errors.value = {};
  submitting.value = true;
  // Disabling the focused submit button drops focus to <body>; decide where it goes afterwards.
  let focusAfter: HTMLElement | null;
  try {
    const created = await ordersStore.createOrder(result.input);
    Object.assign(values, emptyValues());
    statusMessage.showSuccess(
      `Created order for ${formatQuantity(created.quantity)} × ${created.productName}, due ${formatDueDate(created.dueDate)}.`,
    );
    focusAfter = inputs.productName.value; // Ready for the next order.
  } catch (caught) {
    const error = asApiError(caught);
    const { fieldErrors, otherErrors } = toFieldErrors(error.details, FIELDS);
    errors.value = fieldErrors;
    const hasFieldErrors = Object.keys(fieldErrors).length > 0;
    if (!hasFieldErrors || otherErrors.length > 0) {
      statusMessage.showError(otherErrors.length > 0 ? otherErrors.join(' ') : error.message);
    }
    focusAfter = hasFieldErrors ? null : submitButton.value;
  } finally {
    submitting.value = false;
  }

  await nextTick();
  (focusAfter ?? firstInvalidInput())?.focus();
}
</script>

<template>
  <form class="order-form" novalidate @submit.prevent="onSubmit">
    <p class="field-hint order-form__note">All fields are required.</p>

    <div class="field field--wide">
      <label :for="ids.productName.input">Product name</label>
      <input
        :id="ids.productName.input"
        ref="productNameInput"
        v-model="values.productName"
        type="text"
        autocomplete="off"
        required
        :maxlength="PRODUCT_NAME_MAX_LENGTH"
        :aria-invalid="errors.productName ? 'true' : undefined"
        :aria-describedby="describedBy('productName')"
        @input="clearError('productName')"
      />
      <p v-if="errors.productName" :id="ids.productName.error" class="field-error">
        {{ errors.productName }}
      </p>
    </div>

    <div class="field">
      <label :for="ids.quantity.input">Quantity</label>
      <input
        :id="ids.quantity.input"
        ref="quantityInput"
        v-model.number="values.quantity"
        type="number"
        inputmode="numeric"
        required
        min="1"
        :max="QUANTITY_MAX"
        step="1"
        :aria-invalid="errors.quantity ? 'true' : undefined"
        :aria-describedby="describedBy('quantity')"
        @input="clearError('quantity')"
      />
      <p :id="ids.quantity.hint" class="field-hint">
        Whole number, 1 to {{ formatQuantity(QUANTITY_MAX) }}
      </p>
      <p v-if="errors.quantity" :id="ids.quantity.error" class="field-error">
        {{ errors.quantity }}
      </p>
    </div>

    <div class="field">
      <label :for="ids.dueDate.input">Due date</label>
      <input
        :id="ids.dueDate.input"
        ref="dueDateInput"
        v-model="values.dueDate"
        type="date"
        required
        :min="today"
        :aria-invalid="errors.dueDate ? 'true' : undefined"
        :aria-describedby="describedBy('dueDate')"
        @focus="today = toIsoDate(new Date())"
        @input="clearError('dueDate')"
      />
      <p :id="ids.dueDate.hint" class="field-hint">Today or later (UTC)</p>
      <p v-if="errors.dueDate" :id="ids.dueDate.error" class="field-error">
        {{ errors.dueDate }}
      </p>
    </div>

    <div class="order-form__actions">
      <button ref="submitButton" type="submit" class="btn btn-primary" :disabled="submitting">
        {{ submitting ? 'Creating…' : 'Create order' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.order-form {
  display: grid;
  gap: var(--space-4);
  margin-top: var(--space-3);
}

.order-form__note {
  grid-column: 1 / -1;
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.field input {
  width: 100%;
}

.order-form__actions {
  display: flex;
  align-items: flex-start;
}

/* Wide enough for one row: product name gets the most room, the button aligns with the inputs. */
@media (min-width: 48rem) {
  .order-form {
    grid-template-columns: minmax(12rem, 2fr) minmax(8rem, 1fr) minmax(10rem, 1fr) auto;
    align-items: start;
  }

  .order-form__actions {
    /* Label height + gap, so the button lines up with the inputs rather than the labels. */
    padding-top: calc(1.5rem + var(--space-1));
  }
}
</style>
