import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import PasswordInput from '../../../components/ui/PasswordInput';
import Alert from '../../../components/ui/Alert';
import { forgotPasswordSchema } from '../schemas/authSchemas';
import { forgotPassword, parseAuthError } from '../api/authApi';

const RESET_FIELDS = new Set(['username', 'newPassword', 'confirmPassword']);

function ForgotPasswordForm() {
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      username: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    setApiError('');
    setSuccessMessage('');

    try {
      const response = await forgotPassword(values);
      setSuccessMessage(
        response?.message || 'Password updated successfully. You can now sign in.'
      );
      reset();
    } catch (error) {
      const { message, fieldErrors } = parseAuthError(error);

      if (fieldErrors) {
        for (const [field, fieldMessage] of Object.entries(fieldErrors)) {
          if (RESET_FIELDS.has(field)) {
            setError(field, { type: 'server', message: fieldMessage });
          }
        }
      }

      setApiError(message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Alert message={apiError} />
      <Alert variant="success" message={successMessage} />

      {successMessage ? (
        <div className="pt-1">
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_6px_-1px_rgba(79,70,229,0.35)] transition-all duration-150 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Sign In</span>
          </Link>
        </div>
      ) : (
        <>
          <Input
            label="Username"
            type="text"
            autoComplete="username"
            placeholder="john_doe"
            error={errors.username?.message}
            {...register('username')}
          />

          <PasswordInput
            label="New password"
            autoComplete="new-password"
            placeholder="Enter a new password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />

          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <div className="pt-1">
            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingText="Updating password..."
            >
              <span>Update Password</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Button>
          </div>
        </>
      )}

      <div className="border-t border-[#E2DFF8] pt-5">
        <p className="text-sm text-muted">
          Remember your password?{' '}
          <Link
            to="/login"
            className="rounded-xs font-semibold text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Sign in
          </Link>
        </p>
      </div>
    </form>
  );
}

export default ForgotPasswordForm;
