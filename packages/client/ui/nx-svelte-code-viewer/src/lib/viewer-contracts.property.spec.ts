import { render } from '@testing-library/svelte';
import type { Component } from 'svelte';
import { tick } from 'svelte';
import {
	describeCodeViewerContract,
	describeDiffViewerContract,
	describeHighlighterContract,
	type RenderViewer,
} from '@ngeenx/nx-code-viewer-utils/testing';
import { useCodeHighlighter } from './composables/useCodeHighlighter';
import CodeViewer from './organisms/CodeViewer.svelte';
import DiffViewer from './organisms/DiffViewer.svelte';

// The viewer draws over the lines in the next frame. A frame that comes at
// once keeps the property fast.
beforeEach(() => {
	vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) =>
		setTimeout(() => draw(0))
	);
});
afterEach(() => vi.unstubAllGlobals());

async function settle(): Promise<void> {
	await tick();
	for (let turn = 0; turn < 3; turn++) {
		await new Promise(resolve => setTimeout(resolve));
		await tick();
	}
}

function renderWith<TProps extends object>(
	component: Component<TProps>
): RenderViewer<TProps> {
	return async props => {
		const view = render(component, { props } as never);
		await settle();
		return {
			element: view.container,
			update: async next => {
				await view.rerender(next as never);
				await settle();
			},
			unmount: () => view.unmount(),
		};
	};
}

describeCodeViewerContract(renderWith(CodeViewer as never));
describeDiffViewerContract(renderWith(DiffViewer as never));
describeHighlighterContract(() => {
	const highlighter = useCodeHighlighter();
	return {
		highlightLines: highlighter.highlightLines,
		highlight: async options =>
			(await highlighter.highlightToHtml(options)).html,
		fallback: highlighter.createFallbackHtml,
	};
});
