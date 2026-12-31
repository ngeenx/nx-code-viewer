import {
	arrow,
	autoUpdate,
	computePosition,
	flip,
	limitShift,
	offset,
	shift,
} from '@floating-ui/dom';
import type { CodeViewerTheme } from '../types';

export interface ReferencePopoverOptions {
	/** Moved into the popover, and back to its place when that closes. */
	readonly content: HTMLElement;
	readonly theme: CodeViewerTheme;
	readonly onMouseEnter?: () => void;
	readonly onMouseLeave?: () => void;
}

export interface ReferencePopover {
	/** Takes the popover off the page at once and stops all its work. */
	destroy(): void;
}

/** Between the code and the box, the arrow included. */
const GAP = 8;
/** Width of the arrow, as in reference-popover.css. */
const ARROW_SIZE = 16;
/** Keeps the arrow off the rounded corners of the box. */
const ARROW_PADDING = 3;
/** Closest the box comes to the edge of the window. */
const FLIP_PADDING = 5;
const SHIFT_PADDING = { top: 2, bottom: 2, left: 5, right: 5 };
/** The fade out in reference-popover.css. */
const FADE_OUT_MS = 250;

/** Anchors whose `aria-expanded` is ours and not the author's. */
const managedAnchors = new WeakSet<HTMLElement>();

function createPart(doc: Document, name: string): HTMLElement {
	const element = doc.createElement('div');
	element.className = `nx-reference-popover-${name}`;
	return element;
}

/**
 * Opens a popover above the anchor, or below it where there is no room.
 *
 * It follows the anchor until `destroy`. A press outside the box closes it.
 * When to open, and when to close after the pointer left, is up to the caller,
 * who hears of the pointer through `onMouseEnter` and `onMouseLeave`.
 */
export function createReferencePopover(
	anchor: HTMLElement,
	options: ReferencePopoverOptions
): ReferencePopover {
	const doc = anchor.ownerDocument;
	const root = createPart(doc, 'root');
	const box = createPart(doc, 'box');
	const content = createPart(doc, 'content');
	const arrowElement = createPart(doc, 'arrow');

	box.dataset['theme'] = options.theme === 'dark' ? 'dark' : 'light';
	box.dataset['state'] = 'hidden';
	box.setAttribute('role', 'tooltip');
	box.tabIndex = -1;
	// Holds the place of the content, so a viewer finds it for the next popover
	const placeholder = doc.createComment('');
	options.content.replaceWith(placeholder);
	content.append(options.content);
	box.append(content, arrowElement);
	root.append(box);

	const listeners = new AbortController();
	let stopFollowing: (() => void) | null = null;
	let fadeOut: ReturnType<typeof setTimeout> | undefined;
	let isClosing = false;
	let isRemoved = false;
	let isTouch = false;
	let isTouchMove = false;

	if (!anchor.hasAttribute('aria-expanded')) managedAnchors.add(anchor);

	function setExpanded(isExpanded: boolean): void {
		if (managedAnchors.has(anchor)) {
			anchor.setAttribute('aria-expanded', String(isExpanded));
		}
	}

	function roundToPixel(value: number): number {
		const ratio = doc.defaultView?.devicePixelRatio || 1;
		return Math.round(value * ratio) / ratio;
	}

	async function updatePosition(): Promise<void> {
		// Highlighting the code again replaces the anchor.
		if (!anchor.isConnected) {
			close();
			return;
		}

		const { x, y, placement, middlewareData } = await computePosition(
			anchor,
			root,
			{
				placement: 'top',
				middleware: [
					offset(GAP),
					flip({
						fallbackPlacements: ['bottom'],
						fallbackStrategy: 'initialPlacement',
						crossAxis: false,
						padding: FLIP_PADDING,
					}),
					shift({
						padding: SHIFT_PADDING,
						// The arrow stays on the anchor when that leaves the window.
						limiter: limitShift({
							offset: ({ rects }) =>
								Math.min(rects.reference.width, ARROW_SIZE) + ARROW_PADDING,
						}),
					}),
					arrow({ element: arrowElement, padding: ARROW_PADDING }),
				],
			}
		);

		// Closed or destroyed while the position was computed.
		if (isRemoved) return;

		root.style.transform = `translate(${roundToPixel(x)}px, ${roundToPixel(y)}px)`;
		arrowElement.style.left = `${roundToPixel(middlewareData.arrow?.x ?? 0)}px`;
		box.dataset['placement'] = placement;

		if (!isClosing) box.dataset['state'] = 'visible';
	}

	function remove(): void {
		if (isRemoved) return;
		isRemoved = true;
		clearTimeout(fadeOut);
		stopFollowing?.();
		listeners.abort();
		root.remove();
		placeholder.replaceWith(options.content);
		setExpanded(false);
	}

	function close(): void {
		if (isClosing || isRemoved) return;
		isClosing = true;
		listeners.abort();
		box.dataset['state'] = 'hidden';
		setExpanded(false);
		fadeOut = setTimeout(remove, FADE_OUT_MS);
	}

	function onPress(event: Event): void {
		const target = (event.composedPath()[0] ?? event.target) as Node | null;
		if (root.contains(target)) return;
		// A second tap on the code keeps the popover, a click closes it.
		if (isTouch && anchor.contains(target)) return;
		close();
	}

	const { signal } = listeners;
	const passive = { capture: true, passive: true, signal };

	doc.addEventListener(
		'pointerdown',
		event => {
			isTouch = event.pointerType === 'touch';
			isTouchMove = false;
		},
		passive
	);
	doc.addEventListener('touchmove', () => (isTouchMove = true), passive);
	// Safari on iOS sends no mouse events for a tap on plain text.
	doc.addEventListener(
		'touchend',
		event => {
			if (!isTouchMove) onPress(event);
		},
		passive
	);
	doc.addEventListener('mousedown', onPress, passive);
	box.addEventListener('mouseenter', () => options.onMouseEnter?.(), {
		signal,
	});
	box.addEventListener('mouseleave', () => options.onMouseLeave?.(), {
		signal,
	});

	doc.body.append(root);
	setExpanded(true);
	stopFollowing = autoUpdate(anchor, root, () => void updatePosition());

	return { destroy: remove };
}
