import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CodeViewerComponent } from './code-viewer.component';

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
  async function open() {
    const fixture = TestBed.createComponent(CodeViewerComponent);
    const inputs = { code: 'const count = signal(0);', language: 'plaintext', theme: 'light', references };
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.autoDetectChanges();
    await wait(100);
    return { container: fixture.nativeElement as Element, unmount: () => fixture.destroy() };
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
    // jsdom has no layout
    const rect = (x: number) => () =>
      ({ x, y: 300, left: x, top: 300, right: x + 40, bottom: 316, width: 40, height: 16 }) as DOMRect;
    anchor(container, 'signal').getBoundingClientRect = rect(400);
    anchor(container, 'count').getBoundingClientRect = rect(200);
    const transform = () => box()?.parentElement?.style.transform;

    send(anchor(container, 'count'), 'mouseover');
    await vi.waitFor(() => expect(box()?.dataset['state']).toBe('visible'));
    const atCount = transform();
    send(anchor(container, 'count'), 'mouseout');
    await vi.waitFor(() => expect(box()).toBeNull());

    send(anchor(container, 'signal'), 'mouseover');
    await vi.waitFor(() => expect(box()?.dataset['state']).toBe('visible'));
    expect(transform()).not.toBe(atCount);
    send(anchor(container, 'signal'), 'mouseout');
    send(anchor(container, 'count'), 'mouseover');
    await vi.waitFor(() => expect(box()?.textContent).toBe('The number shown.'));
    await vi.waitFor(() => expect(transform()).toBe(atCount));

    expect(document.querySelectorAll('.nx-reference-popover-box')).toHaveLength(1);
    expect(anchor(container, 'signal').getAttribute('aria-expanded')).toBe('false');
    expect(anchor(container, 'count').getAttribute('aria-expanded')).toBe('true');
  });
});
