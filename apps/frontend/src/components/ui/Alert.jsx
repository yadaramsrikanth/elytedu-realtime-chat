import { AlertCircle, CheckCircle2 } from 'lucide-react';

const VARIANT_STYLES = {
  error: {
    container: 'border-red-200 bg-red-50 text-red-700',
    iconClass: 'text-red-600',
    Icon: AlertCircle,
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconClass: 'text-emerald-600',
    Icon: CheckCircle2,
  },
};

function Alert({ message, variant = 'error', className = '' }) {
  if (!message) {
    return null;
  }

  const { container, iconClass, Icon } = VARIANT_STYLES[variant] || VARIANT_STYLES.error;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${container} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export default Alert;
