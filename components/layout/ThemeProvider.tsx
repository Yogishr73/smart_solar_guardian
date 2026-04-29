'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ThemeProviderProps } from 'next-themes/dist/types';

/**
 * ThemeProvider
 * Wraps next-themes so that:
 *  - The app starts in dark mode by default
 *  - The "dark" class is applied to <html> (matches Tailwind darkMode: 'class')
 *  - Hydration flicker is suppressed via `enableSystem={false}`
 */
export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange={false}
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
