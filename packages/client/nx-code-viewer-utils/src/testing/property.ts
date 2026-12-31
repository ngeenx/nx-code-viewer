import fc from 'fast-check';

/**
 * The one place for the settings of the property specs. A committed property
 * replays the same inputs on every run. A hunt overrides both variables:
 *
 *   PBT_RUNS=20000 PBT_SEED=$RANDOM npx vitest run <spec file>
 */
function readNumber(name: string, fallback: number): number {
	const value = process.env[name];
	if (!value) return fallback;
	const number = Number(value);
	if (!Number.isInteger(number)) {
		throw new Error(`${name} must be a whole number, got "${value}"`);
	}
	return number;
}

/** Runs of a property that calls a pure function. */
export const PROPERTY_RUNS = readNumber('PBT_RUNS', 200);

/** Runs of a property that renders a component or loads a grammar. */
export const SLOW_PROPERTY_RUNS = readNumber('PBT_RUNS', 25);

fc.configureGlobal({
	numRuns: PROPERTY_RUNS,
	seed: readNumber('PBT_SEED', 20261231),
});

export { fc };
