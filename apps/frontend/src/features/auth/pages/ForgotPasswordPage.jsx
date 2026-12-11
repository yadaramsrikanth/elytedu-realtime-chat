import AuthLayout from '../components/AuthLayout';
import ForgotPasswordForm from '../components/ForgotPasswordForm';

function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Account Recovery"
      title="Let's get you back."
      subtitle="Reset your password and return to your conversations."
      brandHeadline="Get back to your conversations safely."
      brandSupportingText="Reset your credentials in moments and pick up right where you left off."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
