/**
 * Order status codes as sent over the API and stored in the database.
 * Display labels ("In Progress") belong to the client, so renaming a label never
 * touches the API contract or stored data.
 */
export const ORDER_STATUSES = ['pending', 'in_progress', 'completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Legal status moves. Work must start before it can finish, so there is no
 * pending → completed shortcut, and completed is terminal.
 */
export const ORDER_STATUS_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ['in_progress'],
  in_progress: ['pending', 'completed'],
  completed: [],
};

/** Single source of the transition rule: the server enforces it, the client uses it to pick buttons. */
export function canTransitionStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}
