import { mount } from '@vue/test-utils';
import { parseDiff } from '@ngeenx/nx-code-viewer-utils';
import DiffBlock from './DiffBlock.vue';

function change(name: string, line: number): string {
	return `--- a/${name}\n+++ b/${name}\n@@ -${line} +${line} @@\n-${name}\n+new ${name}`;
}

function hunksOf(...changes: string[]) {
	return parseDiff(changes.join('\n')).hunks;
}

describe('DiffBlock', () => {
	// The same place changed in two files gives two hunks with one header.
	it('drops the hunks of the previous diff when hunks share a header', async () => {
		const wrapper = mount(DiffBlock, {
			props: { hunks: hunksOf(change('a', 5), change('b', 1), change('c', 1)) },
		});

		await wrapper.setProps({
			hunks: hunksOf(change('b', 1), change('c', 1), change('d', 9)),
		});

		expect(
			wrapper.findAll('.diff-line.removed .content').map(line => line.text())
		).toEqual(['b', 'c', 'd']);
	});
});
