import { act, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import {
	describeCodeViewerContract,
	describeDiffViewerContract,
	describeHighlighterContract,
	type RenderViewer,
} from '@ngeenx/nx-code-viewer-utils/testing';
import { useCodeHighlighter } from './hooks/useCodeHighlighter';
import { CodeViewer } from './organisms/code-viewer/CodeViewer';
import { DiffViewer } from './organisms/diff-viewer/DiffViewer';

function renderWith<TProps>(
	toElement: (props: TProps) => ReactElement
): RenderViewer<TProps> {
	return async props => {
		const view = render(toElement(props));
		await act(async () => undefined);
		return {
			element: view.container,
			update: async next => {
				view.rerender(toElement(next));
				await act(async () => undefined);
			},
			unmount: () => view.unmount(),
		};
	};
}

describeCodeViewerContract(renderWith(props => <CodeViewer {...props} />));
describeDiffViewerContract(renderWith(props => <DiffViewer {...props} />));
describeHighlighterContract(() => {
	const highlighter = useCodeHighlighter();
	return {
		highlightLines: highlighter.highlightLines,
		highlight: async options =>
			(await highlighter.highlightToHtml(options)).html,
		fallback: highlighter.buildFallbackHtml,
	};
});
