import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import {
	createCollapsedRangesState,
	type LineRange,
} from '@ngeenx/nx-code-viewer-utils';
import CodeContent from './CodeContent.vue';

const content = ['a', 'b', 'c', 'd']
	.map(line => `<span class="line">${line}</span>`)
	.join('');

// Plain text never gets a second content from the highlighter, so what the
// first content shows is all there is.
describe('CodeContent on its first content', () => {
	async function mountContent(props: Record<string, unknown>) {
		const wrapper = mount(CodeContent, {
			props: { content, rawCode: 'a\nb\nc\nd', ...props },
		});
		await nextTick();
		return wrapper;
	}

	it('marks highlighted and unfocused lines', async () => {
		const wrapper = await mountContent({
			highlightedLinesSet: new Set([2]),
			focusedLinesSet: new Set([1, 2]),
		});
		const lines = wrapper.findAll('.line');

		expect(lines.map(line => line.classes('highlighted'))).toEqual([
			false,
			true,
			false,
			false,
		]);
		expect(lines.map(line => line.classes('unfocused'))).toEqual([
			false,
			false,
			true,
			true,
		]);
	});

	it('hides a collapsed range behind an indicator', async () => {
		const ranges: LineRange[] = [[2, 4]];
		const wrapper = await mountContent({
			collapsedRangesState: createCollapsedRangesState(ranges),
		});

		expect(wrapper.findAll('.collapsed-hidden')).toHaveLength(2);
		expect(
			wrapper.find('.nx-collapse-indicator').attributes('aria-label')
		).toBe('Expand 2 hidden lines');
	});

	it('draws a widget that is always visible', async () => {
		const Mark = defineComponent({ render: () => h('i', { class: 'mark' }) });
		const wrapper = await mountContent({
			lineWidgets: [
				{
					match: /b|c/,
					position: 'left',
					display: 'always',
					lineComponent: Mark,
				},
			],
		});

		expect(wrapper.findAll('.mark')).toHaveLength(2);
	});
});
