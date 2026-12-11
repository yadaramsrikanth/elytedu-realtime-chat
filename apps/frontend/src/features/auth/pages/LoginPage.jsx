import AuthLayout from '../components/AuthLayout';
import LoginForm from '../components/LoginForm';

function LoginPage() {
  return (
    <AuthLayout
      eyebrow="Connectly Workspace"
      title="Welcome back."
      subtitle="Sign in to continue to your conversations."
      brandHeadline="Conversations that bring people together."
      brandSupportingText="A simpler way to stay connected with the people who matter."
    >
      <LoginForm />
    </AuthLayout>
  );
}

export default LoginPage;
