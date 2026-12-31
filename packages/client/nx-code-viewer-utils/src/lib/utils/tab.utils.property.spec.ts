import { describe, expect, it } from 'vitest';
import { fc } from '../../testing';
import { getTabIndexForKey } from './tab.utils';

const tabArb = fc
	.integer({ min: 1, max: 8 })
	.chain(count =>
		fc.record({ count: fc.constant(count), index: fc.nat(count - 1) })
	);

describe('getTabIndexForKey properties', () => {
	it('comes back with the opposite arrow', () => {
		fc.assert(
			fc.property(tabArb, ({ count, index }) => {
				for (const [there, back] of [
					['ArrowLeft', 'ArrowRight'],
					['ArrowRight', 'ArrowLeft'],
				]) {
					const next = getTabIndexForKey(there, index, count) as number;
					expect(getTabIndexForKey(back, next, count)).toBe(index);
				}
			})
		);
	});

	it('visits every tab once in one round of an arrow', () => {
		fc.assert(
			fc.property(
				tabArb,
				fc.constantFrom('ArrowLeft', 'ArrowRight'),
				({ count, index }, key) => {
					const visited = new Set<number>();
					let at = index;
					for (let step = 0; step < count; step++) {
						at = getTabIndexForKey(key, at, count) as number;
						visited.add(at);
					}
					expect(at).toBe(index);
					expect([...visited].sort()).toEqual(
						Array.from({ length: count }, (_, i) => i)
					);
				}
			)
		);
	});
});
