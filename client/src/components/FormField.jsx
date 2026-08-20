import { useState, useId } from 'react';
import { FiEye, FiEyeOff, FiAlertCircle } from 'react-icons/fi';

/**
 * Labelled input with inline error display.
 *
 * The error is wired via aria-describedby and aria-invalid, so a screen
 * reader announces it with the field rather than leaving it as loose red
 * text that only sighted users connect to the input.
 */
export default function FormField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  hint,
  icon: Icon,
  required,
  ...rest
}) {
  const [reveal, setReveal] = useState(false);
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  const isPassword = type === 'password';
  const inputType = isPassword && reveal ? 'text' : type;

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="ml-0.5 text-danger-500" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
        )}

        <input
          id={id}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={[
            'input',
            Icon ? 'pl-10' : '',
            isPassword ? 'pr-11' : '',
            error ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-500/20' : '',
          ].join(' ')}
          {...rest}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            // Excluded from the tab order: it sits between the password field
            // and the submit button, and stopping there on every login is noise.
            tabIndex={-1}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            {reveal ? <FiEyeOff className="size-4" /> : <FiEye className="size-4" />}
          </button>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-danger-500">
          <FiAlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}
