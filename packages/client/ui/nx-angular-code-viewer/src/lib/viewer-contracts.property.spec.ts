import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
	describeCodeViewerContract,
	describeDiffViewerContract,
	describeHighlighterContract,
	type RenderViewer,
} from '@ngeenx/nx-code-viewer-utils/testing';
import { CodeViewerComponent } from './organisms/code-viewer/code-viewer.component';
import { DiffViewerComponent } from './organisms/diff-viewer/diff-viewer.component';
import { CodeHighlighterService } from './services/code-highlighter.service';

function renderWith<TProps extends object>(
	component: Type<unknown>
): RenderViewer<TProps> {
	return async props => {
		const fixture = TestBed.createComponent(component);
		const update = async (next: TProps): Promise<void> => {
			for (const [name, value] of Object.entries(next)) {
				fixture.componentRef.setInput(name, value);
			}
			fixture.detectChanges();
			await fixture.whenStable();
			fixture.detectChanges();
			await fixture.whenStable();
		};
		await update(props);
		return {
			element: fixture.nativeElement as Element,
			update,
			unmount: () => fixture.destroy(),
		};
	};
}

describeCodeViewerContract(renderWith(CodeViewerComponent));
describeDiffViewerContract(renderWith(DiffViewerComponent));
describeHighlighterContract(() => {
	const highlighter = TestBed.inject(CodeHighlighterService);
	return {
		highlightLines: options => highlighter.highlightLines(options),
		highlight: async options => (await highlighter.highlight(options)).html,
		fallback: code => highlighter.buildFallbackHtmlString(code),
	};
});
