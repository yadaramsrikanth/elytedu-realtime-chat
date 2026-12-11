import { z } from 'zod';

const strongPasswordRule = (label = 'Password') =>
  z
    .string()
    .min(1, `${label} is required.`)
    .min(8, `${label} must contain at least 8 characters.`)
    .regex(/[A-Z]/, `${label} must contain at least one uppercase letter.`)
    .regex(/[a-z]/, `${label} must contain at least one lowercase letter.`)
    .regex(/[0-9]/, `${label} must contain at least one number.`)
    .regex(/[^A-Za-z0-9]/, `${label} must contain at least one special character.`);

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required.')
    .email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(1, 'Username is required.')
      .min(3, 'Username must be between 3 and 20 characters.')
      .max(20, 'Username must be between 3 and 20 characters.')
      .regex(
        /^[a-zA-Z0-9_]+$/,
        'Username can only contain letters, numbers, and underscores.'
      ),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required.')
      .email('Please enter a valid email address.'),
    password: strongPasswordRule('Password'),
    confirmPassword: z.string().min(1, 'Confirm password is required.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z
  .object({
    username: z.string().trim().min(1, 'Username is required.'),
    newPassword: strongPasswordRule('New password'),
    confirmPassword: z.string().min(1, 'Confirm password is required.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
