import * as React from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

/* ── Variant & size maps ─────────────────────────────────── */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'solar'   // alias for primary (semantic)
  | 'energy'  // green tinted outline
  | 'outline'; // neutral outlined

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:   'btn--primary',
  solar:     'btn--primary',
  secondary: 'btn--secondary',
  ghost:     'btn--ghost',
  danger:    'btn--danger',
  energy: [
    'bg-energy-500/10 border border-energy-500/30 text-energy-400',
    'hover:bg-energy-500/20 hover:border-energy-400/60 hover:shadow-energy',
  ].join(' '),
  outline: [
    'bg-transparent border border-[var(--border-default)] text-[var(--text-primary)]',
    'hover:border-[var(--border-strong)] hover:bg-[var(--surface-3)]',
  ].join(' '),
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm:   'btn--sm',
  md:   '',       // default btn sizing
  lg:   'btn--lg',
  icon: 'btn--icon',
};

/* ── Props ──────────────────────────────────────────────── */
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Show a spinner and disable the button */
  loading?: boolean;
  /** Icon rendered to the left of the label */
  leftIcon?: React.ReactNode;
  /** Icon rendered to the right of the label */
  rightIcon?: React.ReactNode;
  /** Renders as a full-width block element */
  fullWidth?: boolean;
  /** Render as a different element (e.g. pass Next.js Link via asChild pattern) */
  asChild?: boolean;
}

/* ── Component ───────────────────────────────────────────── */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant   = 'secondary',
      size      = 'md',
      loading   = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      children,
      className,
      disabled,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        aria-disabled={isDisabled}
        aria-busy={loading}
        className={clsx(
          'btn',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          fullWidth && 'w-full',
          loading && 'relative cursor-wait',
          className,
        )}
        {...props}
      >
        {/* Loading spinner overlay */}
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          </span>
        )}

        {/* Content (hidden when loading to preserve width) */}
        <span
          className={clsx(
            'inline-flex items-center gap-2',
            loading && 'invisible',
          )}
        >
          {leftIcon && (
            <span className="shrink-0" aria-hidden>
              {leftIcon}
            </span>
          )}
          {children}
          {rightIcon && (
            <span className="shrink-0" aria-hidden>
              {rightIcon}
            </span>
          )}
        </span>
      </button>
    );
  },
);

Button.displayName = 'Button';

/* ── Icon-only convenience wrapper ──────────────────────── */
export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string; // required for accessibility
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, label, variant = 'ghost', size = 'md', loading = false, className, disabled, ...props }, ref) => {
    const sizeMap = { sm: 'h-7 w-7', md: 'h-8 w-8', lg: 'h-10 w-10' };
    return (
      <button
        ref={ref}
        aria-label={label}
        disabled={disabled || loading}
        aria-busy={loading}
        className={clsx(
          'btn btn--icon',
          VARIANT_CLASSES[variant],
          sizeMap[size],
          loading && 'relative cursor-wait',
          className,
        )}
        {...props}
      >
        {loading
          ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          : <span aria-hidden>{icon}</span>
        }
      </button>
    );
  },
);

IconButton.displayName = 'IconButton';
