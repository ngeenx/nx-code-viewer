/**
 * Reads a map by a name from outside. A plain read of "constructor" gives a
 * function from the prototype instead of nothing.
 */
export function getOwn<TValue>(
	map: Readonly<Partial<Record<string, TValue>>>,
	name: string
): TValue | undefined {
	return Object.prototype.hasOwnProperty.call(map, name)
		? map[name]
		: undefined;
}
