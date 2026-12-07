/**
 * Attributes are held in a JSON column, so the stored shape and the shape
 * commands, forms and JSON files carry are the same. These helpers only prune
 * unset values, in both directions, so no profile has to know its own shape.
 *
 * Nothing here may convert a list into a Set: a Set cannot survive a JSON
 * column, since it serializes to `{}`, which would silently discard every
 * list-valued attribute.
 */

function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (value === null || typeof value !== 'object') return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}

/** Drops unset values at every depth, leaving arrays and scalars as they are. */
function prune(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(prune);
	if (isPlainObject(value)) {
		const result: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(value)) {
			if (entry === undefined || entry === null) continue;
			result[key] = prune(entry);
		}
		return result;
	}
	return value;
}

/**
 * Converts submitted attributes into the shape stored in the database.
 * @param attributes Attributes as submitted by a command.
 * @returns Attributes ready to insert.
 */
export function attributesToStored(attributes: unknown): Record<string, unknown> {
	return (prune(attributes ?? {}) ?? {}) as Record<string, unknown>;
}

/**
 * Converts stored attributes into plain data for forms, JSON and command
 * validation.
 * @param attributes Attributes as read from the database.
 * @returns Plain attributes.
 */
export function attributesFromStored(attributes: unknown): Record<string, unknown> {
	return (prune(attributes ?? {}) ?? {}) as Record<string, unknown>;
}
