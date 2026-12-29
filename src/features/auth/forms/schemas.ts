import { z } from 'zod';
import {
  MISMATCH,
  PASSWORD_MAX,
  PASSWORD_MIN,
  charactersOf,
  passwordTooShort,
} from '../domain/words';

const LONG_EMAIL = 'This email is too long.';
const emailSchema = z
  .string()
  .min(1, 'Enter your email.')
  .max(320, LONG_EMAIL)
  .email('This email looks incomplete. Example: name@mail.com');

const newPasswordSchema = z.string().superRefine((value, context) => {
  const count = charactersOf(value);
  if (count < PASSWORD_MIN) context.addIssue({ code: 'custom', message: passwordTooShort(count) });
  else if (count > PASSWORD_MAX)
    context.addIssue({ code: 'custom', message: 'This password is too long.' });
});
const againSchema = z.string().min(1, 'Type the password again.');

export const createAccountSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Enter your name.').max(160, 'This name is too long.'),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: againSchema,
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: MISMATCH,
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(PASSWORD_MAX, 'This password is too long.'),
});

export const verifyEmailSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter all 6 digits.'),
});

export const passwordOnlySchema = signInSchema.pick({ password: true });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: againSchema,
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: MISMATCH,
  });

export type CreateAccountFormValues = z.infer<typeof createAccountSchema>;
export type SignInFormValues = z.infer<typeof signInSchema>;
export type VerifyEmailFormValues = z.infer<typeof verifyEmailSchema>;
export type PasswordOnlyFormValues = z.infer<typeof passwordOnlySchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export type CreateAccountIntent = {
  displayName: string;
  email: string;
  password: string;
};
export type SignInIntent = SignInFormValues;
export type VerifyEmailIntent = VerifyEmailFormValues;
export type ForgotPasswordIntent = ForgotPasswordFormValues;
export type ResetPasswordIntent = { newPassword: string };
