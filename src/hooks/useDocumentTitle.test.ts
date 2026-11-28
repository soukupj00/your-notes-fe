import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useDocumentTitle } from './useDocumentTitle.ts';

it("leaves the app's name behind, so a screen with no title never shows the last page's", () => {
  const { unmount } = renderHook(() => useDocumentTitle('Archive'));
  expect(document.title).toBe('Archive - YourNotes');

  unmount();

  expect(document.title).toBe('YourNotes');
});
