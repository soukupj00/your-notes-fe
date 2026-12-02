import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

/** Sinking is a Preference stamped onto `<html>` (`DocumentPreferences`). */
export function sinkingOn(): boolean {
  return document.documentElement.hasAttribute('data-sink-checked');
}

/** A list's child indices in the order they are drawn: with Sinking, ticked rows last, each
 *  group in stored order. Mirrors the Sinking rule in `globals.css`; change them together. */
export function drawnOrder(list: ProseMirrorNode, sinking: boolean): number[] {
  const indices = Array.from({ length: list.childCount }, (_, i) => i);
  if (!sinking) return indices;
  const ticked = (i: number) => list.child(i).attrs.checked === true;
  return [...indices.filter((i) => !ticked(i)), ...indices.filter(ticked)];
}
