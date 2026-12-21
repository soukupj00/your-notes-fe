import { publishHeight } from '@/lib/publish-height.ts';

/** The navbar's ref: the root's `scroll-padding-top` reads `--nav-height`. */
export const publishNavHeight = publishHeight('--nav-height');
