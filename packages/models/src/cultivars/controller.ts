import type { JsonValue } from 'jazz-tools';

import { type ControllerContext } from '../controller.js';
import { attributesToStored } from '../cultivars/attributes/index.js';
import {
	type CultivarCollectionCreateCommand,
	type CultivarCollectionUpdateCommand,
	type CultivarCreateCommand,
	type CultivarUpdateCommand
} from '../cultivars/commands.js';
import type { CultivarCollectionImportCommand } from '../cultivars/exportImport.js';
import { allCultivarNames, normalizeCultivarName } from '../cultivars/names.js';
import { AppError } from '../errors.js';
import { type Cultivar, type CultivarCollection } from '../jazz.generated.js';
import { slugify } from '../utils/index.js';
import { cultivarCollectionRows } from './rows.js';

const MAX_INHERITANCE_DEPTH = 16;

/** The ownership a collection and its cultivars are scoped by. */
type Ownership = { gardenId: string | null; userId: string | null };

/** The scope a transaction callback receives. */
type TransactionScope = Parameters<
	Parameters<ControllerContext['db']['transaction']>[0]
>[0];

export class CultivarController {
	constructor(private ctx: ControllerContext) {}

	/**
	 * Authorizes the client to modify a collection and its cultivars.
	 * Garden-owned collections require the garden role; user-owned
	 * collections require the client to be the owner.
	 * @param collection The collection ownership fields to authorize against.
	 */
	async #requireCollectionEdit(collection: Ownership): Promise<void> {
		if (collection.gardenId) {
			await this.ctx.requireRoleForGardenId(
				collection.gardenId,
				'CultivarCollectionEdit'
			);
			return;
		}
		const client = await this.ctx.getClientOrError();
		if (!collection.userId || collection.userId !== client.profile.id) {
			throw new AppError('Not the collection owner.', {
				nonFormErrors: ['Only the owner of this collection may modify it.']
			});
		}
	}

	async #getCollectionOrError(id: string): Promise<CultivarCollection> {
		const collection = await this.ctx.db.one(
			this.ctx.app.cultivarCollections.where({ id })
		);
		if (collection == null) {
			throw new AppError(`Failed to retrieve cultivar collection ${id}`, {
				nonFormErrors: ['Failed to retrieve cultivar collection.']
			});
		}
		return collection;
	}

	async #getCultivarOrError(id: string): Promise<Cultivar> {
		const cultivar = await this.ctx.db.one(this.ctx.app.cultivars.where({ id }));
		if (cultivar == null) {
			throw new AppError(`Failed to retrieve cultivar ${id}`, {
				nonFormErrors: ['Failed to retrieve cultivar.']
			});
		}
		return cultivar;
	}

	/** Every cultivar in a collection. */
	async #cultivarsIn(collectionId: string): Promise<Cultivar[]> {
		return await this.ctx.db.all(this.ctx.app.cultivars.where({ collectionId }));
	}

	/**
	 * Validates a collection's slug is unique among the collections of its owner.
	 * @param ownership The owner of the collection.
	 * @param slug The slug to check.
	 * @param excludeId A collection to ignore (the one being renamed).
	 */
	async #requireUniqueSlug(
		ownership: Ownership,
		slug: string,
		excludeId?: string
	): Promise<void> {
		const existing = await this.ctx.db.one(
			this.ctx.app.cultivarCollections.where(
				ownership.gardenId
					? { gardenId: ownership.gardenId, slug }
					: { userId: ownership.userId, slug }
			)
		);
		if (existing && existing.id !== excludeId) {
			throw new AppError('Cultivar collection slug already exists.', {
				fieldErrors: { name: ['This collection name already exists.'] }
			});
		}
	}

	/**
	 * Computes the denormalized ancestor ids for a collection with the given
	 * parent, rejecting cycles through `collectionId`.
	 * @param parentId The parent collection, if any.
	 * @param collectionId The collection being parented, if it exists yet.
	 * @returns The parent and the parent's ancestors.
	 */
	async #resolveAncestorIds(
		parentId: string | null | undefined,
		collectionId?: string
	): Promise<string[]> {
		if (!parentId) return [];
		if (parentId === collectionId) {
			throw new AppError('Collection cannot inherit from itself.', {
				fieldErrors: { parentId: ['A collection cannot inherit from itself.'] }
			});
		}
		const parent = await this.#getCollectionOrError(parentId);
		const ancestorIds = [...new Set([...parent.ancestorIds, parent.id])];
		if (collectionId && ancestorIds.includes(collectionId)) {
			throw new AppError('Cultivar collection inheritance cycle.', {
				fieldErrors: { parentId: ['This would create an inheritance cycle.'] }
			});
		}
		if (ancestorIds.length > MAX_INHERITANCE_DEPTH) {
			throw new AppError('Cultivar collection inheritance too deep.', {
				fieldErrors: {
					parentId: [`Inheritance is limited to ${MAX_INHERITANCE_DEPTH} levels.`]
				}
			});
		}
		return ancestorIds;
	}

	/**
	 * Validates a cultivar's parent is in the same collection or one of the
	 * collection's ancestors, and that it does not create a cycle.
	 * @param collection The collection the cultivar is in.
	 * @param parentId The proposed parent cultivar.
	 * @param cultivarId The cultivar being parented, if it exists yet.
	 */
	async #requireValidCultivarParent(
		collection: CultivarCollection,
		parentId: string,
		cultivarId?: string
	): Promise<void> {
		let currentId: string | null = parentId;
		for (let depth = 0; currentId && depth < MAX_INHERITANCE_DEPTH; depth++) {
			if (currentId === cultivarId) {
				throw new AppError('Cultivar inheritance cycle.', {
					fieldErrors: { parentId: ['This would create an inheritance cycle.'] }
				});
			}
			const current: Cultivar = await this.#getCultivarOrError(currentId);
			if (depth === 0) {
				const inScope =
					current.collectionId === collection.id ||
					collection.ancestorIds.includes(current.collectionId);
				if (!inScope) {
					throw new AppError('Cultivar parent out of scope.', {
						fieldErrors: {
							parentId: [
								'The parent must be in this collection or a collection it inherits from.'
							]
						}
					});
				}
			}
			currentId = current.parentId ?? null;
		}
	}

	/**
	 * Validates a cultivar's names are unique, ignoring case and punctuation,
	 * among its own names and every name in its collection.
	 * @param collectionId The collection the cultivar is in.
	 * @param name The cultivar's primary name.
	 * @param names The cultivar's other names.
	 * @param excludeId A cultivar to ignore (the one being updated).
	 */
	async #requireUniqueCultivarNames(
		collectionId: string,
		name: string,
		names: string[],
		excludeId?: string
	): Promise<void> {
		const claimed = new Set<string>([normalizeCultivarName(name)]);
		for (const otherName of names) {
			const normalized = normalizeCultivarName(otherName);
			if (claimed.has(normalized)) {
				throw new AppError('Duplicate cultivar name.', {
					fieldErrors: {
						names: [`"${otherName}" is already one of this cultivar's names.`]
					}
				});
			}
			claimed.add(normalized);
		}

		for (const sibling of await this.#cultivarsIn(collectionId)) {
			if (sibling.id === excludeId) continue;
			const siblingNames = new Set(
				allCultivarNames(sibling).map(normalizeCultivarName)
			);
			if (siblingNames.has(normalizeCultivarName(name))) {
				throw new AppError('Cultivar name already exists.', {
					fieldErrors: {
						name: [
							`"${name}" is already a name of "${sibling.name}" in this collection.`
						]
					}
				});
			}
			const clashing = names.find((otherName) =>
				siblingNames.has(normalizeCultivarName(otherName))
			);
			if (clashing) {
				throw new AppError('Cultivar name already exists.', {
					fieldErrors: {
						names: [
							`"${clashing}" is already a name of "${sibling.name}" in this collection.`
						]
					}
				});
			}
		}
	}

	/** Creates a cultivar collection owned by a garden or the client. */
	createCollection = async (
		data: CultivarCollectionCreateCommand
	): Promise<CultivarCollection> => {
		/** Garden ownership overrides user ownership. */
		const client = await this.ctx.getClientOrError();
		const ownership: Ownership = data.gardenId
			? { gardenId: data.gardenId, userId: null }
			: { gardenId: null, userId: data.userId ?? client.profile.id };
		await this.#requireCollectionEdit(ownership);

		const slug = slugify(data.name);
		await this.#requireUniqueSlug(ownership, slug);
		const ancestorIds = await this.#resolveAncestorIds(data.parentId);

		const collection = this.ctx.db.insert(this.ctx.app.cultivarCollections, {
			...ownership,
			name: data.name,
			slug,
			visibility: data.visibility,
			description: data.description,
			tags: data.tags,
			parentId: data.parentId ?? null,
			ancestorIds
		});
		await collection.wait({ tier: 'global' });
		return collection.value;
	};

	/**
	 * Creates a collection and all of its cultivars from an export, in one
	 * transaction. Cultivars are inserted parents first so their parent ids can
	 * be resolved.
	 */
	importCollection = async (
		data: CultivarCollectionImportCommand
	): Promise<CultivarCollection> => {
		const client = await this.ctx.getClientOrError();
		const ownership: Ownership = data.gardenId
			? { gardenId: data.gardenId, userId: null }
			: { gardenId: null, userId: data.userId ?? client.profile.id };
		await this.#requireCollectionEdit(ownership);

		const slug = slugify(data.collection.name);
		await this.#requireUniqueSlug(ownership, slug);
		const rows = cultivarCollectionRows(data, {
			collectionId: crypto.randomUUID(),
			slug,
			gardenId: ownership.gardenId,
			userId: ownership.userId,
			cultivarId: () => crypto.randomUUID()
		});

		const imported = await this.ctx.db.transaction(async (transaction) => {
			const { id, ...collectionRow } = rows.collection;
			const collection = await transaction.insert(
				this.ctx.app.cultivarCollections,
				collectionRow,
				{ id }
			);
			for (const row of rows.cultivars) {
				const { id: cultivarId, ...cultivarRow } = row;
				await transaction.insert(this.ctx.app.cultivars, cultivarRow, {
					id: cultivarId
				});
			}
			return collection;
		});
		return imported.value;
	};

	/**
	 * Updates a cultivar collection. Reparenting rewrites the denormalized
	 * ancestorIds of the collection and all of its descendants.
	 */
	updateCollection = async (
		id: string,
		data: CultivarCollectionUpdateCommand
	): Promise<void> => {
		const collection = await this.#getCollectionOrError(id);
		await this.#requireCollectionEdit(collection);

		const newSlug = data.name ? slugify(data.name) : undefined;
		if (newSlug && newSlug !== collection.slug) {
			await this.#requireUniqueSlug(collection, newSlug, id);
		}

		const reparent =
			data.parentId !== undefined && data.parentId !== collection.parentId;
		const newAncestorIds = reparent
			? await this.#resolveAncestorIds(data.parentId, id)
			: [...collection.ancestorIds];

		await this.ctx.db.transaction(async (transaction) => {
			transaction.update(this.ctx.app.cultivarCollections, id, {
				...(data.name && newSlug ? { name: data.name, slug: newSlug } : {}),
				...(data.visibility !== undefined ? { visibility: data.visibility } : {}),
				...(data.description !== undefined ? { description: data.description } : {}),
				...(data.tags !== undefined ? { tags: data.tags } : {}),
				...(reparent
					? { parentId: data.parentId ?? null, ancestorIds: newAncestorIds }
					: {})
			});

			if (reparent) {
				await this.#rewriteDescendantAncestors(transaction, id, newAncestorIds);
			}
		});
	};

	/**
	 * Rewrites the ancestorIds of every descendant of a collection after it
	 * moved.
	 * @param transaction The transaction to write in.
	 * @param collectionId The collection which moved.
	 * @param collectionAncestorIds The collection's new ancestors.
	 */
	async #rewriteDescendantAncestors(
		transaction: TransactionScope,
		collectionId: string,
		collectionAncestorIds: string[]
	): Promise<void> {
		const descendants = await this.ctx.db.all(
			this.ctx.app.cultivarCollections.where({
				ancestorIds: { contains: collectionId }
			})
		);
		/** Parents are processed before their children, shallowest first. */
		descendants.sort((a, b) => a.ancestorIds.length - b.ancestorIds.length);

		const resolved = new Map<string, string[]>([[collectionId, collectionAncestorIds]]);
		for (const descendant of descendants) {
			const parentAncestorIds = resolved.get(descendant.parentId ?? '');
			if (!parentAncestorIds) continue;
			const ancestorIds = [
				...new Set([...parentAncestorIds, descendant.parentId as string])
			];
			resolved.set(descendant.id, ancestorIds);
			transaction.update(this.ctx.app.cultivarCollections, descendant.id, {
				ancestorIds
			});
		}
	}

	/**
	 * Deletes a cultivar collection. Per the design, child collections which
	 * inherit from it first receive a copy of its cultivars (except names they
	 * already define), and are reparented to its parent.
	 */
	deleteCollection = async (id: string): Promise<void> => {
		const collection = await this.#getCollectionOrError(id);
		await this.#requireCollectionEdit(collection);

		const collectionCultivars = await this.#cultivarsIn(id);
		/** Parents before children, so copies can be re-linked as they are made. */
		const cultivarIds = new Set(collectionCultivars.map((cultivar) => cultivar.id));
		const orderedCultivars = [...collectionCultivars].sort(
			(a, b) =>
				this.#depthWithin(a, collectionCultivars) -
				this.#depthWithin(b, collectionCultivars)
		);

		const children = await this.ctx.db.all(
			this.ctx.app.cultivarCollections.where({ parentId: id })
		);
		const descendants = await this.ctx.db.all(
			this.ctx.app.cultivarCollections.where({ ancestorIds: { contains: id } })
		);

		await this.ctx.db.transaction(async (transaction) => {
			for (const child of children) {
				const subtreeIds = [
					child.id,
					...descendants
						.filter((descendant) => descendant.ancestorIds.includes(child.id))
						.map((descendant) => descendant.id)
				];
				const subtreeCultivars = await this.ctx.db.all(
					this.ctx.app.cultivars.where({ collectionId: { in: subtreeIds } })
				);

				/** Every name the child's own cultivars answer to, normalized, to the cultivar. */
				const childNames = new Map<string, string>();
				for (const childCultivar of subtreeCultivars) {
					if (childCultivar.collectionId !== child.id) continue;
					for (const name of allCultivarNames(childCultivar)) {
						childNames.set(normalizeCultivarName(name), childCultivar.id);
					}
				}

				/** Maps deleted cultivar ids to their replacement in this child. */
				const replacementIds = new Map<string, string>();
				for (const cultivar of orderedCultivars) {
					/** The child already defines the name: its cultivar overrides the copy. */
					const existingId = childNames.get(normalizeCultivarName(cultivar.name));
					if (existingId) {
						replacementIds.set(cultivar.id, existingId);
						continue;
					}
					/** Other names the child already uses stay with the child. */
					const copiedNames = [...cultivar.names].filter(
						(name) => !childNames.has(normalizeCultivarName(name))
					);
					const parentId = cultivar.parentId
						? (replacementIds.get(cultivar.parentId) ?? cultivar.parentId)
						: null;
					const copy = await transaction.insert(this.ctx.app.cultivars, {
						collectionId: child.id,
						gardenId: child.gardenId,
						name: cultivar.name,
						names: copiedNames,
						category: cultivar.category,
						tags: [...cultivar.tags],
						abbreviation: cultivar.abbreviation,
						scientificName: cultivar.scientificName,
						description: cultivar.description,
						attributes: cultivar.attributes,
						createdAt: new Date(),
						parentId
					});
					replacementIds.set(cultivar.id, copy.id);
					for (const name of [cultivar.name, ...copiedNames]) {
						childNames.set(normalizeCultivarName(name), copy.id);
					}
				}

				/** Re-link cultivars in the subtree which inherited from a deleted cultivar. */
				for (const subtreeCultivar of subtreeCultivars) {
					const replacementId =
						subtreeCultivar.parentId && cultivarIds.has(subtreeCultivar.parentId)
							? replacementIds.get(subtreeCultivar.parentId)
							: undefined;
					if (replacementId) {
						transaction.update(this.ctx.app.cultivars, subtreeCultivar.id, {
							parentId: replacementId
						});
					}
				}

				const newAncestorIds = [...collection.ancestorIds].filter(
					(ancestorId) => ancestorId !== id
				);
				transaction.update(this.ctx.app.cultivarCollections, child.id, {
					parentId: collection.parentId,
					ancestorIds: newAncestorIds
				});
				await this.#rewriteDescendantAncestors(transaction, child.id, newAncestorIds);
			}

			for (const cultivar of collectionCultivars) {
				transaction.delete(this.ctx.app.cultivars, cultivar.id);
			}
			transaction.delete(this.ctx.app.cultivarCollections, id);
		});
	};

	/** Number of ancestors a cultivar has within the given set. */
	#depthWithin(cultivar: Cultivar, scope: Cultivar[]): number {
		const byId = new Map(scope.map((entry) => [entry.id, entry]));
		let depth = 0;
		let current: Cultivar | undefined = cultivar;
		while (
			current?.parentId &&
			byId.has(current.parentId) &&
			depth < MAX_INHERITANCE_DEPTH
		) {
			current = byId.get(current.parentId);
			depth++;
		}
		return depth;
	}

	/** Creates a cultivar in a collection. */
	createCultivar = async (data: CultivarCreateCommand): Promise<Cultivar> => {
		const collection = await this.#getCollectionOrError(data.collectionId);
		await this.#requireCollectionEdit(collection);
		await this.#requireUniqueCultivarNames(collection.id, data.name, data.names);
		if (data.parentId) {
			await this.#requireValidCultivarParent(collection, data.parentId);
		}

		const cultivar = this.ctx.db.insert(this.ctx.app.cultivars, {
			collectionId: collection.id,
			gardenId: collection.gardenId,
			name: data.name,
			names: data.names,
			category: data.category ?? null,
			tags: data.tags,
			abbreviation: data.abbreviation,
			scientificName: data.scientificName ?? null,
			description: data.description,
			parentId: data.parentId ?? null,
			attributes: attributesToStored(data.attributes) as JsonValue,
			createdAt: new Date()
		});
		await cultivar.wait({ tier: 'global' });
		return cultivar.value;
	};

	/** Updates a cultivar. Attributes, if present, replace the stored attributes. */
	updateCultivar = async (id: string, data: CultivarUpdateCommand): Promise<void> => {
		const cultivar = await this.#getCultivarOrError(id);
		const collection = await this.#getCollectionOrError(cultivar.collectionId);
		await this.#requireCollectionEdit(collection);

		if (data.name !== undefined || data.names !== undefined) {
			await this.#requireUniqueCultivarNames(
				collection.id,
				data.name ?? cultivar.name,
				data.names ?? [...cultivar.names],
				id
			);
		}
		if (data.parentId) {
			await this.#requireValidCultivarParent(collection, data.parentId, id);
		}

		await this.ctx.db
			.update(this.ctx.app.cultivars, id, {
				...(data.name !== undefined ? { name: data.name } : {}),
				...(data.names !== undefined ? { names: data.names } : {}),
				...(data.abbreviation !== undefined ? { abbreviation: data.abbreviation } : {}),
				...(data.scientificName !== undefined
					? { scientificName: data.scientificName }
					: {}),
				...(data.description !== undefined ? { description: data.description } : {}),
				...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
				...(data.category !== undefined ? { category: data.category } : {}),
				...(data.tags !== undefined ? { tags: data.tags } : {}),
				...(data.attributes
					? {
							attributes: attributesToStored(data.attributes) as JsonValue,
							createdAt: new Date()
						}
					: {})
			})
			.wait({ tier: 'global' });
	};

	/** Deletes a cultivar. Cultivars which inherited from it are reparented to its parent. */
	deleteCultivar = async (id: string): Promise<void> => {
		const cultivar = await this.#getCultivarOrError(id);
		const collection = await this.#getCollectionOrError(cultivar.collectionId);
		await this.#requireCollectionEdit(collection);

		const children = await this.ctx.db.all(
			this.ctx.app.cultivars.where({ parentId: id })
		);
		await this.ctx.db.transaction(async (transaction) => {
			for (const child of children) {
				transaction.update(this.ctx.app.cultivars, child.id, {
					parentId: cultivar.parentId
				});
			}
			transaction.delete(this.ctx.app.cultivars, id);
		});
	};
}
