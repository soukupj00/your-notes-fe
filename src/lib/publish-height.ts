/**
 * A ref callback that publishes the element's border-box height as a CSS variable on the root, so
 * scroll padding can keep focus and `scrollIntoView` clear of sticky chrome. Measured, because that
 * chrome changes height with the route, the width and the keyboard.
 */
export function publishHeight<T extends HTMLElement = HTMLElement>(variable: `--${string}`) {
  return (element: T) => {
    const root = document.documentElement.style;
    // The layout size, not the drawn rect: a dialog's entrance scales what it holds.
    const observer = new ResizeObserver(([entry]) => {
      root.setProperty(variable, `${entry.borderBoxSize[0].blockSize}px`);
    });
    observer.observe(element, { box: 'border-box' });
    return () => {
      observer.disconnect();
      root.removeProperty(variable);
    };
  };
}
