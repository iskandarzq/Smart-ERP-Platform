// Response shapes. These are plain interfaces rather than Zod schemas: the server
// builds them, so the compiler already checks them, and validating our own responses
// at runtime would add cost without catching anything new.
import type { OrderStatus } from './order-status';

export interface OrderDto {
  /** UUID. The UI shows a short form. */
  id: string;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date `YYYY-MM-DD`, with no time or timezone. */
  dueDate: string;
  /**
   * Integer 0–100, higher = more urgent; always 0 for completed orders. Computed when read,
   * from quantity and days until due. Never stored, because it changes daily.
   */
  priorityScore: number;
  /** ISO 8601 UTC timestamp. */
  createdAt: string;
  /** ISO 8601 UTC timestamp. */
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface AuthUserDto {
  id: string;
  username: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUserDto;
}

/** Closed set, so the client can switch on it exhaustively. Extend it when a new error type appears. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'INVALID_STATUS_TRANSITION'
  | 'INTERNAL_ERROR';

/** One field-level problem. `path` is dot-joined (e.g. "quantity") so forms can link it via aria-describedby. */
export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  };
}
