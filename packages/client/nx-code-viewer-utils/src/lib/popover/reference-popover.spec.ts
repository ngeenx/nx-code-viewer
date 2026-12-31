// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	createReferencePopover,
	type ReferencePopover,
	type ReferencePopoverOptions,
} from './reference-popover';

const WINDOW = { width: 1000, height: 600 };
const BOX = { width: 200, height: 60 };

let anchorTop: number;
let anchorLeft: number;
let anchor: HTMLElement;
let open: ReferencePopover[];

function create(
	options: Partial<ReferencePopoverOptions> = {}
): ReferencePopover {
	const content = document.createElement('p');
	content.textContent = 'A reactive value.';
	const popover = createReferencePopover(anchor, {
		content,
		theme: 'dark',
		...options,
	});
	open.push(popover);
	return popover;
}

const part = (name: string) =>
	document.querySelector<HTMLElement>(`.nx-reference-popover-${name}`);
const settle = () => vi.advanceTimersByTimeAsync(0);
const position = () =>
	(part('root')?.style.transform.match(/-?[\d.]+/g) ?? []).map(Number);

function press(target: Element, pointerType: string, ...types: string[]) {
	const pointer = new Event('pointerdown', { bubbles: true });
	Object.assign(pointer, { pointerType });
	target.dispatchEvent(pointer);
	for (const type of types) {
		target.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
	}
}

/** Listeners on the window and the document that nothing removed yet. */
function watchListeners(): Set<string> {
	const live = new Set<string>();
	const ids = new Map<unknown, number>();
	const keyOf = (type: string, listener: unknown) => {
		if (!ids.has(listener)) ids.set(listener, ids.size);
		return `${type} ${ids.get(listener)}`;
	};
	for (const target of [window, document]) {
		const add = target.addEventListener.bind(target);
		const remove = target.removeEventListener.bind(target);
		vi.spyOn(target, 'addEventListener').mockImplementation(
			(type: string, listener: never, options?: unknown) => {
				const key = keyOf(type, listener);
				live.add(key);
				(options as AddEventListenerOptions)?.signal?.addEventListener(
					'abort',
					() => live.delete(key)
				);
				add(type, listener, options as AddEventListenerOptions);
			}
		);
		vi.spyOn(target, 'removeEventListener').mockImplementation(
			(type: string, listener: never, options?: unknown) => {
				live.delete(keyOf(type, listener));
				remove(type, listener, options as EventListenerOptions);
			}
		);
	}
	return live;
}

beforeEach(() => {
	vi.useFakeTimers();
	open = [];
	anchorTop = 300;
	anchorLeft = 400;
	anchor = document.createElement('span');
	document.body.append(anchor);

	// jsdom has no layout: the anchor is 40 by 16, the box has a fixed size.
	const isBox = (element: Element) =>
		element === part('root') || element === part('box');
	const rect = (x: number, y: number, width: number, height: number) =>
		({
			x,
			y,
			width,
			height,
			left: x,
			top: y,
			right: x + width,
			bottom: y + height,
		}) as DOMRect;
	vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
		function (this: Element) {
			if (this === anchor) return rect(anchorLeft, anchorTop, 40, 16);
			return isBox(this) ? rect(0, 0, BOX.width, BOX.height) : rect(0, 0, 0, 0);
		}
	);
	for (const [property, size] of [
		['offsetWidth', 'width'],
		['offsetHeight', 'height'],
	] as const) {
		vi.spyOn(HTMLElement.prototype, property, 'get').mockImplementation(
			function (this: HTMLElement) {
				if (isBox(this)) return BOX[size];
				return this === part('arrow') ? 16 : 0;
			}
		);
	}
	for (const [property, size] of [
		['clientWidth', 'width'],
		['clientHeight', 'height'],
	] as const) {
		vi.spyOn(Element.prototype, property, 'get').mockImplementation(function (
			this: Element
		) {
			if (this === document.documentElement) return WINDOW[size];
			return isBox(this) ? BOX[size] : 0;
		});
	}
});

afterEach(() => {
	open.forEach(popover => popover.destroy());
	document.body.replaceChildren();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe('createReferencePopover', () => {
	describe('elements', () => {
		it('shows the content in a tooltip at the end of the body', async () => {
			create();
			await settle();
			expect(document.body.lastElementChild).toBe(part('root'));
			expect(part('box')?.getAttribute('role')).toBe('tooltip');
			expect(part('content')?.textContent).toBe('A reactive value.');
			expect(part('box')?.dataset['state']).toBe('visible');
		});

		it('names the theme on the box', () => {
			create({ theme: 'light' });
			expect(part('box')?.dataset['theme']).toBe('light');
		});

		it('stays hidden until it has a position', async () => {
			create();
			expect(part('box')?.dataset['state']).toBe('hidden');
			expect(part('root')?.style.transform).toBe('');
			await settle();
			expect(part('root')?.style.transform).not.toBe('');
		});
	});

	describe('placement', () => {
		it('sits 8 px above the middle of the anchor', async () => {
			create();
			await settle();
			expect(part('box')?.dataset['placement']).toBe('top');
			expect(position()).toEqual([320, 300 - 8 - BOX.height]);
			expect(part('arrow')?.style.left).toBe('92px');
		});

		it('moves below the anchor when it does not fit above', async () => {
			anchorTop = 5 + BOX.height + 8 - 1;
			create();
			await settle();
			expect(part('box')?.dataset['placement']).toBe('bottom');
			expect(position()).toEqual([320, anchorTop + 16 + 8]);
		});

		it('stays above with exactly 5 px left', async () => {
			anchorTop = 5 + BOX.height + 8;
			create();
			await settle();
			expect(part('box')?.dataset['placement']).toBe('top');
		});

		it('keeps 5 px to the side and the arrow on the anchor', async () => {
			anchorLeft = 20;
			create();
			await settle();
			expect(position()[0]).toBe(5);
			expect(part('box')?.dataset['placement']).toBe('top');
			// Middle of the anchor, less the side and half the arrow
			expect(part('arrow')?.style.left).toBe(`${40 - 5 - 8}px`);
		});

		it('follows the anchor when the page scrolls', async () => {
			create();
			await settle();
			anchorTop = 200;
			window.dispatchEvent(new Event('scroll'));
			await settle();
			expect(position()).toEqual([320, 200 - 8 - BOX.height]);
		});
	});

	describe('pointer', () => {
		it('reports the pointer entering and leaving the box', () => {
			const onMouseEnter = vi.fn();
			const onMouseLeave = vi.fn();
			create({ onMouseEnter, onMouseLeave });

			part('box')?.dispatchEvent(new MouseEvent('mouseenter'));
			expect(onMouseEnter).toHaveBeenCalledTimes(1);
			expect(onMouseLeave).not.toHaveBeenCalled();

			part('box')?.dispatchEvent(new MouseEvent('mouseleave'));
			expect(onMouseLeave).toHaveBeenCalledTimes(1);
		});

		it('fades out after a press outside and leaves the page', async () => {
			create();
			await settle();
			press(document.body, 'mouse', 'mousedown');
			expect(part('box')?.dataset['state']).toBe('hidden');
			await vi.advanceTimersByTimeAsync(249);
			expect(part('root')).not.toBeNull();
			await vi.advanceTimersByTimeAsync(1);
			expect(part('root')).toBeNull();
		});

		it('does not come back when the page scrolls during the fade', async () => {
			create();
			await settle();
			press(document.body, 'mouse', 'mousedown');
			window.dispatchEvent(new Event('scroll'));
			await settle();
			expect(part('box')?.dataset['state']).toBe('hidden');
		});

		it('stays open after a press inside', async () => {
			create();
			await settle();
			press(part('content') as HTMLElement, 'mouse', 'mousedown');
			expect(part('box')?.dataset['state']).toBe('visible');
		});

		it('closes on a mouse press on the anchor, not on a tap', async () => {
			create();
			await settle();
			press(anchor, 'touch', 'touchend', 'mousedown');
			expect(part('box')?.dataset['state']).toBe('visible');
			press(anchor, 'mouse', 'mousedown');
			expect(part('box')?.dataset['state']).toBe('hidden');
		});

		it('closes on a tap outside, not on a scroll by touch', async () => {
			create();
			await settle();
			press(document.body, 'touch', 'touchmove', 'touchend');
			expect(part('box')?.dataset['state']).toBe('visible');
			press(document.body, 'touch', 'touchend');
			expect(part('box')?.dataset['state']).toBe('hidden');
		});
	});

	describe('aria-expanded', () => {
		it('is true while open, also the second time', () => {
			create().destroy();
			expect(anchor.getAttribute('aria-expanded')).toBe('false');
			create();
			expect(anchor.getAttribute('aria-expanded')).toBe('true');
		});

		it('leaves a value of the author alone', () => {
			anchor.setAttribute('aria-expanded', 'false');
			create();
			expect(anchor.getAttribute('aria-expanded')).toBe('false');
		});
	});

	describe('cleanup', () => {
		it('puts the content back where it came from', async () => {
			const host = document.createElement('div');
			host.innerHTML = '<i></i><p>Hint</p><b></b>';
			document.body.append(host);
			const before = host.innerHTML;
			const popover = create({
				content: host.querySelector('p') as HTMLElement,
			});
			expect(host.querySelector('p')).toBeNull();
			popover.destroy();
			expect(host.innerHTML).toBe(before);

			create({ content: host.querySelector('p') as HTMLElement });
			await settle();
			press(document.body, 'mouse', 'mousedown');
			await vi.advanceTimersByTimeAsync(250);
			expect(host.innerHTML).toBe(before);
		});

		it('leaves the page at once on destroy', async () => {
			const popover = create();
			await settle();
			popover.destroy();
			expect(part('root')).toBeNull();
		});

		it('ignores a position that arrives after destroy', async () => {
			const popover = create();
			const root = part('root') as HTMLElement;
			const box = part('box') as HTMLElement;
			popover.destroy();
			await settle();
			expect(root.style.transform).toBe('');
			expect(box.dataset['state']).toBe('hidden');
		});

		it('removes every listener and timer', async () => {
			const live = watchListeners();
			const popover = create();
			await settle();
			expect([...live].join()).toMatch(/mousedown/);
			expect([...live].join()).toMatch(/scroll/);

			popover.destroy();
			expect([...live]).toEqual([]);
			expect(vi.getTimerCount()).toBe(0);
		});

		it('can be destroyed twice, and while it fades out', async () => {
			const popover = create();
			await settle();
			press(document.body, 'mouse', 'mousedown');
			popover.destroy();
			expect(part('root')).toBeNull();
			expect(() => popover.destroy()).not.toThrow();
			expect(vi.getTimerCount()).toBe(0);
		});

		it('closes when the anchor left the page', async () => {
			create();
			await settle();
			anchor.remove();
			window.dispatchEvent(new Event('resize'));
			await vi.advanceTimersByTimeAsync(250);
			expect(part('root')).toBeNull();
		});
	});
});
