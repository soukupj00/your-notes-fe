import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The app's own type sizes (`--text-*` in globals.css); unlisted, tailwind-merge reads them as colours.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ['title', 'body', 'label'] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Lossy plain text for search and previews. Not a sanitizer: the input is our editor's HTML. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** One rem in px right now: the root font steps up on a large screen (DESIGN.md Layout). */
export function rootFontPx(): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}
