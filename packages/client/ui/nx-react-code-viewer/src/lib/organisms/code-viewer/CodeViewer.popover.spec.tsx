import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodeViewer } from './CodeViewer';

const references = [
  { textMatch: /signal/g, type: 'info' as const, content: 'A reactive value.' },
  { textMatch: /count/g, type: 'info' as const, content: 'The number shown.' },
];

const box = () => document.querySelector<HTMLElement>('.nx-reference-popover-box');
const anchor = (container: Element, text: string) =>
  [...container.querySelectorAll<HTMLElement>('.nx-ref-info')].find(
    (element) => element.textContent === text,
  ) as HTMLElement;
const send = (element: Element, type: string, bubbles = true) =>
  element.dispatchEvent(new MouseEvent(type, { bubbles }));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('reference popover', () => {
  afterEach(cleanup);

  async function open(refs: Parameters<typeof CodeViewer>[0]['references'] = references) {
    const view = render(
      <CodeViewer code="const count = signal(0);" language="plaintext" theme="light" references={refs} />,
    );
    await wait(100);
    return view;
  }

  it('opens for the code under the pointer', async () => {
    const { container } = await open();
    send(anchor(container, 'signal'), 'mouseover');
    expect(box()).toBeNull();
    await vi.waitFor(() => expect(box()?.dataset['state']).toBe('visible'));

    expect(box()?.textContent).toBe('A reactive value.');
    expect(box()?.dataset['theme']).toBe('light');
    expect(anchor(container, 'signal').getAttribute('aria-expanded')).toBe('true');
  });

  it('stays open while the pointer is in the box and closes after it left', async () => {
    const { container } = await open();
    send(anchor(container, 'signal'), 'mouseover');
    await vi.waitFor(() => expect(box()?.dataset['state']).toBe('visible'));

    send(anchor(container, 'signal'), 'mouseout');
    send(box() as HTMLElement, 'mouseenter', false);
    await wait(200);
    expect(box()?.dataset['state']).toBe('visible');

    send(box() as HTMLElement, 'mouseleave', false);
    await vi.waitFor(() => expect(box()).toBeNull());
  });

  it('leaves the page with the viewer', async () => {
    const { container, unmount } = await open();
    send(anchor(container, 'signal'), 'mouseover');
    await vi.waitFor(() => expect(box()).not.toBeNull());
    unmount();
    await vi.waitFor(() => expect(box()).toBeNull());
  });

  it('moves to the next reference', async () => {
    const { container } = await open();
    send(anchor(container, 'signal'), 'mouseover');
    await vi.waitFor(() => expect(box()).not.toBeNull());
    send(anchor(container, 'signal'), 'mouseout');
    send(anchor(container, 'count'), 'mouseover');
    await vi.waitFor(() => expect(box()?.textContent).toBe('The number shown.'));
    expect(document.querySelectorAll('.nx-reference-popover-box')).toHaveLength(1);
    expect(anchor(container, 'signal').getAttribute('aria-expanded')).toBe('false');
  });

  it('renders a component and unmounts it without a warning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Hint = ({ matchedText }: { matchedText: string }) => <b>Hint for {matchedText}</b>;
    const { container, unmount } = await open([{ textMatch: /signal/g, type: 'info', content: Hint }]);
    send(anchor(container, 'signal'), 'mouseover');
    await vi.waitFor(() => expect(box()?.textContent).toBe('Hint for signal'));
    unmount();
    await wait(20);
    // The other messages ask for act(), which these real timers do without
    expect(error.mock.calls.filter(([message]) => /unmount/.test(message))).toEqual([]);
    error.mockRestore();
  });
});
