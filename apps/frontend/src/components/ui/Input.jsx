import { forwardRef, useId } from 'react';

const Input = forwardRef(function Input(
  { label, id, error, rightElement, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[13px] font-medium text-ink"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : undefined}
          className={`block w-full rounded-xl border bg-white px-4 py-3 text-sm text-ink placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 focus:outline-none focus:ring-[3px] ${
            error
              ? 'border-red-400 bg-red-50/50 focus:border-red-500 focus:bg-white focus:ring-red-500/15'
              : 'border-[#DDD9F8] hover:border-[#C4BEF5] focus:border-primary focus:ring-primary/15'
          } ${rightElement ? 'pr-11' : ''} ${className}`}
          {...props}
        />

        {rightElement && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3">
            {rightElement}
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export default Input;
