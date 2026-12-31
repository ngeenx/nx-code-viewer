import { expect, it } from 'vitest';

it('loads on a server, without a document', async () => {
	expect(typeof document).toBe('undefined');
	const module = await import('./reference-popover');
	expect(module.createReferencePopover).toBeTypeOf('function');
});
