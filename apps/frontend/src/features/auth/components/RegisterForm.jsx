import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import PasswordInput from '../../../components/ui/PasswordInput';
import Alert from '../../../components/ui/Alert';
import { registerSchema } from '../schemas/authSchemas';
import { parseAuthError, registerUser } from '../api/authApi';

const REGISTER_FIELDS = new Set(['username', 'email', 'password', 'confirmPassword']);

function RegisterForm() {
  const navigate = useNavigate();
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  // Briefly show confirmation before routing to /login without auto-login.
  useEffect(() => {
    if (!successMessage) {
      return undefined;
    }

    const timer = setTimeout(() => {
      navigate('/login', { replace: true });
    }, 1200);

    return () => clearTimeout(timer);
  }, [successMessage, navigate]);

  const onSubmit = async (values) => {
    setApiError('');
    setSuccessMessage('');

    try {
      const response = await registerUser(values);
      setSuccessMessage(
        response?.message || 'Account created successfully. Redirecting to sign in...'
      );
    } catch (error) {
      const { message, fieldErrors } = parseAuthError(error);

      if (fieldErrors) {
        for (const [field, fieldMessage] of Object.entries(fieldErrors)) {
          if (REGISTER_FIELDS.has(field)) {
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

      <Input
        label="Username"
        type="text"
        autoComplete="username"
        placeholder="john_doe"
        error={errors.username?.message}
        {...register('username')}
      />

      <Input
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register('email')}
      />

      <PasswordInput
        label="Password"
        autoComplete="new-password"
        placeholder="Create a strong password"
        error={errors.password?.message}
        {...register('password')}
      />

      <PasswordInput
        label="Confirm password"
        autoComplete="new-password"
        placeholder="Re-enter your password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <div className="pt-1">
        <Button
          type="submit"
          isLoading={isSubmitting}
          disabled={Boolean(successMessage)}
          loadingText="Creating account..."
        >
          <span>Create Account</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </div>

      <div className="border-t border-[#E2DFF8] pt-5">
        <p className="text-sm text-muted">
          Already have an account?{' '}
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

export default RegisterForm;
