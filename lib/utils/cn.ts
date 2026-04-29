/**
 * lib/utils/cn.ts
 * ─────────────────────────────────────────────────────────────
 * Class-name utility: merges Tailwind classes with intelligent
 * conflict resolution via tailwind-merge, with clsx for
 * conditional/array support.
 *
 * This is the canonical `cn()` helper used throughout the
 * project — replaces ad-hoc `clsx()` calls where Tailwind
 * class merging is needed.
 * ─────────────────────────────────────────────────────────────
 */

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge Tailwind CSS classes without style conflicts.
 *
 * @example
 * cn('px-4 py-2', condition && 'bg-solar-500', 'px-6')
 * // → 'py-2 bg-solar-500 px-6'  (px-4 overridden by px-6)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Variant builder helper — maps a variant key to a class string.
 * Useful for building component variant APIs without a full CVA dependency.
 *
 * @example
 * const getVariantClass = variantMap({
 *   primary: 'btn--primary',
 *   secondary: 'btn--secondary',
 * });
 * getVariantClass('primary') // → 'btn--primary'
 * getVariantClass('unknown') // → '' (safe fallback)
 */
export function variantMap<T extends string>(
  map: Record<T, string>,
): (variant: T | undefined | null, fallback?: string) => string {
  return (variant, fallback = '') => {
    if (!variant) return fallback;
    return map[variant] ?? fallback;
  };
}

/**
 * Conditionally apply a class string when a condition is true.
 * Thin wrapper for readability in JSX.
 */
export function cx(condition: boolean | undefined | null, className: string): string {
  return condition ? className : '';
}
