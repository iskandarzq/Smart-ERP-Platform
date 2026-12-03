import { z } from 'zod';

export const USERNAME_MAX_LENGTH = 50;
/** Caps the input handed to bcrypt.compare so oversized payloads can't waste CPU. */
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Login only checks presence and size. Password policy (length, complexity) belongs to
 * account creation, which doesn't exist; enforcing it here would only reveal the policy.
 */
export const loginSchema = z.strictObject({
  username: z
    .string()
    .trim()
    .min(1, 'Username is required')
    .max(USERNAME_MAX_LENGTH, `Username must be at most ${USERNAME_MAX_LENGTH} characters`),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`),
});

export type LoginInput = z.infer<typeof loginSchema>;
