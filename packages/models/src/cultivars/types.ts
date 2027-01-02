import type { JsonValue } from 'jazz-tools';

import type {
	Cultivar as GeneratedCultivar,
	CultivarCollection as GeneratedCultivarCollection
} from '../jazz.generated.js';
import type { CultivarAttributes } from './attributes/index.js';

/**
 * Controls the visibility of the collection.
 * HIDDEN: the collection is visible only to those who are members of the garden,
 * or only to the user if the collection is associated with a user.
 * UNLISTED: the collection is visibile to anyone but is not listed
 *     on any public page - a link is required.
 * PUBLIC: the collection is visible to anyone and may be searchable.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const CultivarCollectionVisibilityEnumOptions = [
	'HIDDEN',
	'UNLISTED',
	'PUBLIC'
] as const;

/**
 * What kind of plant the cultivar is, for browsing and filtering. Set on a crop
 * and inherited by its varieties. Uses such as cover cropping are tags.
 */
export const CultivarCategoryEnumOptions = [
	'VEGETABLE',
	'FRUIT',
	'HERB',
	'FLOWER',
	'COVER_CROP',
	'OTHER'
] as const;

export type CultivarCategory = (typeof CultivarCategoryEnumOptions)[number];
export type CultivarCollectionVisibility =
	(typeof CultivarCollectionVisibilityEnumOptions)[number];

/**
 * The typed views of the generated rows. Attributes are a JSON column, so the
 * generated type says only `JsonValue`; these narrow it to the shape the
 * command schema defines, which is what the database actually holds.
 */
export type Cultivar = Omit<GeneratedCultivar, 'attributes' | 'category'> & {
	category: CultivarCategory | null;
	attributes: CultivarAttributes;
};
export type CultivarCollection = GeneratedCultivarCollection;

/**
 * Narrows a stored row's JSON attributes column to the typed shape. Reads come
 * back as `JsonValue`, since the column is JSON; what it actually holds is
 * whatever the command schema validated on the way in.
 */
export const asCultivar = (row: GeneratedCultivar): Cultivar => row as Cultivar;

/**
 * The same, for an attributes value on its own: a plant's cultivar overrides
 * are a JSON column of the same shape, held outside a cultivar row.
 */
export const asCultivarAttributes = (stored: JsonValue): CultivarAttributes =>
	stored as CultivarAttributes;
