import { Loader2 } from 'lucide-react';

function Button({
  children,
  type = 'button',
  isLoading = false,
  loadingText,
  disabled = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-accent px-5 py-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_-2px_rgba(79,70,229,0.35)] transition-all duration-150 hover:brightness-105 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0 ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      <span className="inline-flex items-center gap-2">
        {isLoading && loadingText ? loadingText : children}
      </span>
    </button>
  );
}

export default Button;
