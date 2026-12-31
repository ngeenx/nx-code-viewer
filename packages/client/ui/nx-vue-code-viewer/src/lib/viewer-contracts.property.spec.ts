import { flushPromises, mount } from '@vue/test-utils';
import type { Component } from 'vue';
import {
	describeCodeViewerContract,
	describeDiffViewerContract,
	describeHighlighterContract,
	type RenderViewer,
} from '@ngeenx/nx-code-viewer-utils/testing';
import { useCodeHighlighter } from './composables/useCodeHighlighter';
import CodeViewer from './organisms/code-viewer/CodeViewer.vue';
import DiffViewer from './organisms/diff-viewer/DiffViewer.vue';

function renderWith<TProps extends object>(
	component: Component
): RenderViewer<TProps> {
	return async props => {
		const wrapper = mount(component, { props: { ...props } });
		await flushPromises();
		return {
			element: wrapper.element,
			update: async next => {
				await wrapper.setProps({ ...next });
				await flushPromises();
			},
			unmount: () => wrapper.unmount(),
		};
	};
}

describeCodeViewerContract(renderWith(CodeViewer));
describeDiffViewerContract(renderWith(DiffViewer));
describeHighlighterContract(() => {
	const highlighter = useCodeHighlighter();
	return {
		highlightLines: highlighter.highlightLines,
		highlight: async options =>
			(await highlighter.highlightToHtml(options)).html,
		fallback: highlighter.createFallbackHtml,
	};
});
