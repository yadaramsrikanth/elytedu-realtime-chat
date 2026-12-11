import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import { loginSchema } from '../schemas/authSchemas';
import { loginUser, parseAuthError } from '../api/authApi';
import { connectSocket } from '../../../socket/socket';

function LoginForm({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values) => {
    setApiError('');

    try {
      const response = await loginUser(values);
      const token = response?.data?.token;
      const user = response?.data?.user;

      if (!token) {
        setApiError('Sign in succeeded, but no session token was received.');
        return;
      }

      localStorage.setItem('token', token);
      if (user) {
        localStorage.setItem('user', JSON.stringify(user));
      }
      connectSocket();

      // Hook point for Zustand auth store integration in the next step.
      if (onLoginSuccess) {
        onLoginSuccess({ token, user });
      }

      navigate('/chat', { replace: true });
    } catch (error) {
      const { message, fieldErrors } = parseAuthError(error);

      if (fieldErrors) {
        for (const [field, fieldMessage] of Object.entries(fieldErrors)) {
          if (field === 'email' || field === 'password') {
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

      <Input
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register('email')}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="login-password"
            className="block text-[13px] font-medium text-ink"
          >
            Password
          </label>
          <Link
            to="/forgot-password"
            className="rounded-xs text-xs font-medium text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Forgot password?
          </Link>
        </div>

        <Input
          id="login-password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
          {...register('password')}
        />
      </div>

      <div className="pt-1">
        <Button type="submit" isLoading={isSubmitting} loadingText="Signing in...">
          <span>Sign In</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </div>

      <div className="border-t border-[#E2DFF8] pt-5">
        <p className="text-sm text-muted">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="rounded-xs font-semibold text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Create one
          </Link>
        </p>
      </div>
    </form>
  );
}

export default LoginForm;
