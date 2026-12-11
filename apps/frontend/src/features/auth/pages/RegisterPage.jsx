import AuthLayout from '../components/AuthLayout';
import RegisterForm from '../components/RegisterForm';

function RegisterPage() {
  return (
    <AuthLayout
      eyebrow="Get Started"
      title="Create your account."
      subtitle="Join Connectly and start connecting with people."
      brandHeadline="Start your next conversation in seconds."
      brandSupportingText="Create your Connectly profile to message teammates and friends in real time."
    >
      <RegisterForm />
    </AuthLayout>
  );
}

export default RegisterPage;
