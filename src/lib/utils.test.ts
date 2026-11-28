/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cn, stripHtml } from './utils';

describe('stripHtml', () => {
  it('removes tags and keeps text content', () => {
    expect(stripHtml('<p>Hello <strong>world</strong></p>')).toBe('Hello world');
  });

  it('collapses whitespace left behind by removed tags', () => {
    expect(stripHtml('<ul><li>a</li><li>b</li></ul>')).toBe('a b');
  });

  it('decodes common entities', () => {
    expect(stripHtml('<p>Tom &amp; Jerry &lt;3</p>')).toBe('Tom & Jerry <3');
    expect(stripHtml('a&nbsp;b')).toBe('a b');
  });

  it('returns an empty string for empty, null, or undefined input', () => {
    expect(stripHtml('')).toBe('');
    expect(stripHtml(null)).toBe('');
    expect(stripHtml(undefined)).toBe('');
  });
});

/** Read from disk: Vitest runs with `css: false` (see `globals.test.ts`). */
const THEME = readFileSync('src/styles/globals.css', 'utf8').match(/@theme \{([^}]*)\}/)?.[1] ?? '';
const tokens = (namespace: string) =>
  [...THEME.matchAll(new RegExp(`--${namespace}-([a-z-]+?):`, 'g'))]
    .map((match) => match[1])
    .filter((name) => !name.includes('--'));

describe('cn', () => {
  it('finds the theme tokens it checks', () => {
    expect(['text', 'shadow', 'radius'].map((namespace) => tokens(namespace).length)).not.toContain(
      0
    );
  });

  it.each(tokens('text'))(
    'keeps text-%s next to a colour, and it replaces a stock size',
    (name) => {
      expect(cn(`text-${name}`, 'text-muted-foreground')).toBe(
        `text-${name} text-muted-foreground`
      );
      expect(cn('text-sm', `text-${name}`)).toBe(`text-${name}`);
    }
  );

  it.each(tokens('shadow'))(
    'keeps shadow-%s next to a colour, and it replaces a stock shadow',
    (name) => {
      expect(cn(`shadow-${name}`, 'shadow-primary')).toBe(`shadow-${name} shadow-primary`);
      expect(cn('shadow-xs', `shadow-${name}`)).toBe(`shadow-${name}`);
    }
  );

  it.each(tokens('radius'))('lets rounded-%s replace a stock radius', (name) => {
    expect(cn('rounded-md', `rounded-${name}`)).toBe(`rounded-${name}`);
  });
});
