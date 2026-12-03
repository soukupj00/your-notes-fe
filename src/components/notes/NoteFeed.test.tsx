import { screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithStore as render } from '@/test/store.tsx';
import { NoteFeed } from './NoteFeed.tsx';

vi.mock('@/hooks/useReducedMotion.ts', () => ({
  useReducedMotion: () => true,
}));

describe('NoteFeed', () => {
  // WebKit drops the list role from an unstyled list outside `nav`, and with it VoiceOver's count.
  it('keeps an explicit list role', () => {
    render(
      <NoteFeed notes={[]} mode="stack" label="Notes" onSelect={vi.fn()} headingRef={createRef()} />
    );

    // By label: the feed is hidden until its layout is measured, which jsdom never does.
    expect(screen.getByLabelText('Notes')).toHaveAttribute('role', 'list');
  });

  it('hands the label to leave out to every Card', () => {
    const now = new Date().toISOString();
    const tag = (id: string) => ({ id, name: id, createdAt: now, updatedAt: now });
    const note = {
      id: 'n1',
      header: 'Big shop',
      body: '',
      state: 'active' as const,
      createdAt: now,
      updatedAt: now,
      tags: [tag('Errands'), tag('Home')],
    };
    render(
      <NoteFeed
        notes={[note]}
        mode="stack"
        label="Notes"
        onSelect={vi.fn()}
        headingRef={createRef()}
        omitTagId="Errands"
      />
    );

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.queryByText('Errands')).not.toBeInTheDocument();
  });
});
