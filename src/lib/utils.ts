import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The app's own `@theme` sizes, shadows and radii (globals.css): unlisted, tailwind-merge keeps a
// stock class beside them or drops them as colours. `utils.test.ts` holds this list to the stylesheet.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title', 'body', 'label'],
      shadow: ['rest', 'lift', 'note', 'note-lift'],
      radius: ['card', 'control'],
    },
  },
});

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
