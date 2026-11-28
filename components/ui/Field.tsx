import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatNumberInput, parseNumberInput } from '../../lib/format';

export const inputClass =
  'h-11 w-full rounded-lg border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 disabled:opacity-60 aria-[invalid=true]:border-expense aria-[invalid=true]:focus:ring-red-500/15';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: (id: string, describedBy: string | undefined) => React.ReactNode;
}

/** Label + kontrol + pesan error/hint yang terhubung via aria. */
export const Field: React.FC<FieldProps> = ({ label, error, hint, optional, className = '', children }) => {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-center justify-between text-sm font-medium text-ink-2">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-muted">Opsional</span>}
      </label>
      {children(id, error || hint ? msgId : undefined)}
      {(error || hint) && (
        <p id={msgId} className={`mt-1.5 text-xs ${error ? 'text-expense' : 'text-muted'}`} role={error ? 'alert' : undefined}>
          {error || hint}
        </p>
      )}
    </div>
  );
};

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...rest }, ref) => <input ref={ref} className={`${inputClass} ${className}`} {...rest} />,
);
Input.displayName = 'Input';

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className = '', children, ...rest }) => (
  <div className="relative">
    <select className={`${inputClass} appearance-none pr-10 ${className}`} {...rest}>
      {children}
    </select>
    <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
  </div>
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className = '', ...rest }) => (
  <textarea className={`${inputClass} h-auto min-h-[80px] py-2.5 ${className}`} {...rest} />
);

interface AmountInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> {
  value: number;
  onValueChange: (v: number) => void;
  size?: 'md' | 'xl';
}

/** Input nominal Rupiah: memformat "1.250.000" saat mengetik, keyboard numerik di mobile. */
export const AmountInput = React.forwardRef<HTMLInputElement, AmountInputProps>(
  ({ value, onValueChange, size = 'md', className = '', ...rest }, ref) => (
    <div className="relative">
      <span
        className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-muted ${size === 'xl' ? 'text-xl' : 'text-[15px]'}`}
      >
        Rp
      </span>
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value ? formatNumberInput(String(value)) : ''}
        onChange={(e) => onValueChange(parseNumberInput(e.target.value))}
        placeholder="0"
        className={`${inputClass} num font-semibold ${
          size === 'xl' ? 'h-16 pl-12 text-3xl tracking-tight sm:text-[32px]' : 'pl-10'
        } ${className}`}
        {...rest}
      />
    </div>
  ),
);
AmountInput.displayName = 'AmountInput';

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; activeClass?: string }[];
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** SegmentedControl — radiogroup yang bisa dinavigasi keyboard. */
export function Segmented<T extends string>({ value, onChange, options, label, size = 'md', className = '' }: SegmentedProps<T>) {
  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(options[(i + 1) % options.length].value);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(options[(i - 1 + options.length) % options.length].value);
    }
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={`flex gap-1 rounded-xl bg-subtle p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`flex-1 whitespace-nowrap rounded-lg font-semibold transition-all ${size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-3 py-2 text-sm'} ${
              active ? `bg-surface shadow-sm ${o.activeClass ?? 'text-ink'}` : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
