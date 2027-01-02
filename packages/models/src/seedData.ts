import {
	type Cultivar,
	DEFAULT_CULTIVAR_COLLECTION_ID,
	exactRange
} from './cultivars/index.js';
import {
	type AnnualLifecycleMilestone,
	type Origin,
	type PlantExpectedObservationCommand,
	type PlantObservationId,
	addDays,
	generateExpectedHistories
} from './plants/index.js';
import { seedUuid } from './utils/seedUuid.js';
import { type Position, historyGetRange } from './workspaces/index.js';

/**
 * A representative slice of a real garden - three cultivars across three
 * origins, and six plants spanning already-growing, already-expired,
 * not-yet-started, mid-harvest, and still-drafted - shared by
 * apps/demo's own in-browser seed (apps/demo/src/lib/seeds/) and any
 * development seed. Both need the same cultivar/plant/draft-bucket content; they
 * differ only in the garden/user/workspace scaffolding around it (the dev
 * seed also exercises multiple gardens and membership roles that the
 * single-user demo has no use for), so only that shared slice lives here -
 * each caller still builds its own garden/workspace/user rows.
 */

/**
 * The three cultivars the seed plants are built from. They are not inserted: the plants refer
 * to the default collection's Lettuce, Tomato and Carrot by name, and these only supply the
 * timings the plants' histories are generated from.
 */
const cultivarCollectionId = DEFAULT_CULTIVAR_COLLECTION_ID;

export const lettuce: Cultivar = {
	id: seedUuid('lettuce'),
	collectionId: cultivarCollectionId,
	gardenId: null,
	scientificName: null,
	parentId: null,
	category: 'VEGETABLE',
	tags: [],
	name: 'lettuce',
	names: ['leaf lettuce'],
	abbreviation: 'Le',
	description: 'A fast-growing, cold-hardy leafy green.',
	attributes: {
		annualLifeCycle: {
			sowToGerm: exactRange(5),
			germToTransplant: exactRange(20),
			germToFirstHarvest: exactRange(45),
			firstToLastHarvest: exactRange(20),
			lastHarvestToExpiry: exactRange(10)
		},
		displayColor: { fill: '#46A758', outline: '#71D083' },
		sowingWindows: {
			directSeed: {
				lastFrost: { open: -14, close: 21 },
				firstFrost: { open: -60, close: -14 }
			}
		},
		origin: {
			preferred: 'SEED_TO_TRANSPLANT',
			allowed: ['DIRECT_SEED', 'SEED_TO_TRANSPLANT', 'SEEDLING_TO_TRANSPLANT']
		},
		sowing: {
			sunExposure: ['PARTIAL_SHADE'],
			plantingDepth: exactRange(0.003),
			rowSpacing: exactRange(0.3)
		},
		interplanting: { minimumDistance: 0.25 },
		expectedGeometry: {
			geometryType: 'ELLIPSE',
			seedSize: 0.01,
			seedlingSize: 0.05,
			firstHarvestSize: 0.3,
			lastHarvestSize: 0.35,
			expirySize: 0.3
		}
	},
	createdAt: new Date()
};
export const tomato: Cultivar = {
	id: seedUuid('tomato'),
	collectionId: cultivarCollectionId,
	gardenId: null,
	scientificName: null,
	parentId: null,
	category: 'VEGETABLE',
	tags: [],
	name: 'tomato',
	names: ['tomatoes', 'love apple'],
	abbreviation: 'To',
	description: 'A frost-tender fruiting crop, started indoors and transplanted out.',
	attributes: {
		annualLifeCycle: {
			sowToGerm: exactRange(7),
			germToTransplant: exactRange(35),
			germToFirstHarvest: exactRange(80),
			firstToLastHarvest: exactRange(60),
			lastHarvestToExpiry: exactRange(20)
		},
		displayColor: { fill: '#E5484D', outline: '#FF9592' },
		sowingWindows: {
			transplantOut: {
				lastFrost: { open: 14, close: 42 },
				firstFrost: { open: -90, close: -60 }
			}
		},
		origin: {
			preferred: 'SEED_TO_TRANSPLANT',
			allowed: ['DIRECT_SEED', 'SEED_TO_TRANSPLANT', 'SEEDLING_TO_TRANSPLANT']
		},
		sowing: {
			sunExposure: ['FULL_SUN'],
			plantingDepth: exactRange(0.006),
			rowSpacing: exactRange(0.9)
		},
		interplanting: { minimumDistance: 0.6 },
		expectedGeometry: {
			geometryType: 'RECTANGLE',
			seedSize: 0.02,
			seedlingSize: 0.08,
			firstHarvestSize: 0.6,
			lastHarvestSize: 0.65,
			expirySize: 0.6
		}
	},
	createdAt: new Date()
};
export const carrot: Cultivar = {
	id: seedUuid('carrot'),
	collectionId: cultivarCollectionId,
	gardenId: null,
	scientificName: null,
	parentId: null,
	category: 'VEGETABLE',
	tags: [],
	name: 'carrot',
	names: ['carrots'],
	abbreviation: 'Ca',
	description: 'A direct-seeded root crop that does not transplant well.',
	attributes: {
		annualLifeCycle: {
			sowToGerm: exactRange(10),
			germToFirstHarvest: exactRange(70),
			firstToLastHarvest: exactRange(14),
			lastHarvestToExpiry: exactRange(7)
		},
		displayColor: { fill: '#F76B15', outline: '#FFA057' },
		sowingWindows: {
			directSeed: {
				lastFrost: { open: -7, close: 28 },
				firstFrost: { open: -70, close: -20 }
			}
		},
		origin: { preferred: 'DIRECT_SEED', allowed: ['DIRECT_SEED'] },
		sowing: {
			sunExposure: ['FULL_SUN'],
			plantingDepth: exactRange(0.006),
			rowSpacing: exactRange(0.3)
		},
		interplanting: { minimumDistance: 0.05 },
		expectedGeometry: {
			geometryType: 'ELLIPSE',
			seedSize: 0.005,
			seedlingSize: 0.02,
			firstHarvestSize: 0.05,
			lastHarvestSize: 0.06,
			expirySize: 0.05
		}
	},
	createdAt: new Date()
};

/**
 * Builds every row needed for one Plant - lifespans, geometry/location
 * history, and expected observations - by calling the same
 * generateExpectedHistories used by the real Add Plants stamp, rather than
 * hand-writing dates that would drift from the generation logic they're
 * meant to represent. `recordedObservations` is a function of the computed
 * expected observations (not a plain list) so a seeded recorded event can be
 * expressed relative to its expected counterpart - e.g. "sown two days later
 * than planned" - the way a real recordedLifespan eventually diverges from
 * its expectedLifespan.
 */
function buildSeedPlant(input: {
	/** Readable key every row's id below is derived from, unique within the seed. */
	plantKey: string;
	gardenId: string;
	workspaceId: string;
	cultivar: Cultivar;
	origin: Origin;
	anchorMilestone: AnnualLifecycleMilestone;
	anchorDate: Date;
	coordinate: Position;
	draftBucketId?: string;
	recordedObservations?: (
		expectedObservations: PlantExpectedObservationCommand[]
	) => { type: PlantObservationId; date: Date; data?: Record<string, unknown> }[];
}) {
	const { geometries, location, expectedObservations } = generateExpectedHistories({
		expectedGeometryProfile: input.cultivar.attributes.expectedGeometry,
		annualLifecycleProfile: input.cultivar.attributes.annualLifeCycle,
		originProfile: input.cultivar.attributes.origin,
		origin: input.origin,
		anchorMilestone: input.anchorMilestone,
		anchorDate: input.anchorDate,
		gardenId: input.gardenId,
		workspaceId: input.workspaceId,
		coordinate: input.coordinate
	});
	const recordedObservations = input.recordedObservations?.(expectedObservations) ?? [];

	const expectedLifespanId = seedUuid(`${input.plantKey}-expected`);
	const recordedLifespanId = seedUuid(`${input.plantKey}-recorded`);
	const geometryHistoryId = seedUuid(`${input.plantKey}-expected-geometry`);
	const locationHistoryId = seedUuid(`${input.plantKey}-expected-location`);
	const locationId = seedUuid(`${input.plantKey}-expected-location-1`);

	const geometryRows = geometries.map((geometry, index) => ({
		id: seedUuid(`${input.plantKey}-expected-geometry-${index}`),
		gardenId: input.gardenId,
		geometryHistoryId,
		name: geometry.name,
		type: geometry.type,
		date: geometry.date,
		scaleFactor: geometry.scaleFactor,
		rotation: geometry.rotation,
		rectangleLength: geometry.rectangleLength,
		rectangleWidth: geometry.rectangleWidth,
		polygonNumSides: geometry.polygonNumSides,
		polygonRadius: geometry.polygonRadius,
		ellipseLength: geometry.ellipseLength,
		ellipseWidth: geometry.ellipseWidth,
		linesClosed: geometry.linesClosed
	}));

	const observationRows = [
		...expectedObservations.map((observation, index) => ({
			id: seedUuid(`${input.plantKey}-expected-observation-${index}`),
			gardenId: input.gardenId,
			type: observation.type,
			entityIds: [expectedLifespanId],
			date: observation.date
		})),
		...recordedObservations.map((observation, index) => ({
			id: seedUuid(`${input.plantKey}-recorded-observation-${index}`),
			gardenId: input.gardenId,
			type: observation.type,
			entityIds: [recordedLifespanId],
			date: observation.date,
			data: observation.data
		}))
	];

	const dateRange = historyGetRange([
		...geometries,
		location,
		...expectedObservations,
		...recordedObservations
	]);

	return {
		plant: {
			id: seedUuid(input.plantKey),
			gardenId: input.gardenId,
			cultivarName: input.cultivar.name,
			cultivarAttributes: {},
			expectedLifespanId,
			recordedLifespanId,
			beginDate: dateRange?.min.date ?? input.anchorDate,
			endDate: dateRange?.max.date ?? input.anchorDate,
			quantity: 1,
			draftBucketId: input.draftBucketId ?? null
		},
		lifespans: [
			{
				id: expectedLifespanId,
				gardenId: input.gardenId,
				origin: input.origin,
				geometryHistoryId,
				locationHistoryId
			},
			{ id: recordedLifespanId, gardenId: input.gardenId, origin: input.origin }
		],
		geometryHistories: [{ id: geometryHistoryId, gardenId: input.gardenId }],
		geometries: geometryRows,
		locationHistories: [
			{
				id: locationHistoryId,
				gardenId: input.gardenId,
				workspaceIds: [input.workspaceId]
			}
		],
		locations: [
			{
				id: locationId,
				gardenId: input.gardenId,
				locationHistoryId,
				workspaceId: location.workspaceId,
				x: location.coordinate.x,
				y: location.coordinate.y,
				date: location.date
			}
		],
		observations: observationRows
	};
}

/**
 * The shared six-plant slice - everything a caller needs to spread into its
 * own BulkInsert, scoped to its own garden/workspace/draft-bucket-creator.
 * `draftBucketId` defaults to a fixed id since both current callers run
 * against entirely separate databases (a local dev server vs. an in-browser
 * demo instance), so there's no real collision risk in reusing it.
 */
export function buildSeedGardenPlants(params: {
	gardenId: string;
	workspaceId: string;
	draftBucketCreatorId: string;
	draftBucketId?: string;
	/** Defaults to the real current day, so the seeded Timeline/Calendar show a relevant mix whenever this actually runs. */
	today?: Date;
}) {
	const today = params.today ?? new Date();
	const draftBucketId =
		params.draftBucketId ?? seedUuid('draft-bucket-fall-succession');

	const lettuceGrowing = buildSeedPlant({
		plantKey: 'lettuce-growing',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: lettuce,
		origin: 'DIRECT_SEED',
		anchorMilestone: 'GERMINATION',
		anchorDate: addDays(today, -20),
		coordinate: { x: 2, y: 2 }
	});
	const tomatoTransplanted = buildSeedPlant({
		plantKey: 'tomato-transplanted',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: tomato,
		origin: 'SEED_TO_TRANSPLANT',
		anchorMilestone: 'TRANSPLANT',
		anchorDate: addDays(today, -10),
		coordinate: { x: -3, y: 6 },
		/** Sown two days later than planned - a small, realistic divergence between the plan and what actually happened. */
		recordedObservations: (expected) => {
			const seedDate = expected.find(
				(observation) => observation.type === 'plant-seed'
			)?.date;
			return seedDate
				? [{ type: 'plant-seed' as const, date: addDays(seedDate, 2) }]
				: [];
		}
	});
	const carrotExpired = buildSeedPlant({
		plantKey: 'carrot-expired',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: carrot,
		origin: 'DIRECT_SEED',
		anchorMilestone: 'EXPIRY',
		anchorDate: addDays(today, -5),
		coordinate: { x: 4, y: -2 },
		/** A fully-lived plant: every expected milestone actually happened, right on schedule. */
		recordedObservations: (expected) =>
			expected.map((observation) => ({
				type: observation.type,
				date: observation.date
			}))
	});
	const lettuceUpcoming = buildSeedPlant({
		plantKey: 'lettuce-upcoming',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: lettuce,
		origin: 'DIRECT_SEED',
		anchorMilestone: 'SEED',
		anchorDate: addDays(today, 7),
		coordinate: { x: 6, y: -4 }
	});
	const tomatoHarvesting = buildSeedPlant({
		plantKey: 'tomato-harvesting',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: tomato,
		origin: 'SEEDLING_TO_TRANSPLANT',
		anchorMilestone: 'FIRST_HARVEST',
		anchorDate: today,
		coordinate: { x: -6, y: 3 },
		/** A harvest with real recorded data, demonstrating the info point popup's data fields. */
		recordedObservations: () => [
			{
				type: 'plant-harvest',
				date: today,
				data: {
					mass: 1.2,
					quality: 'average',
					description: 'First cherry tomatoes of the season.'
				}
			}
		]
	});
	const lettuceDraft = buildSeedPlant({
		plantKey: 'lettuce-draft',
		gardenId: params.gardenId,
		workspaceId: params.workspaceId,
		cultivar: lettuce,
		origin: 'DIRECT_SEED',
		anchorMilestone: 'SEED',
		anchorDate: today,
		coordinate: { x: -1, y: -6 },
		draftBucketId
	});

	const seedPlants = [
		lettuceGrowing,
		tomatoTransplanted,
		carrotExpired,
		lettuceUpcoming,
		tomatoHarvesting,
		lettuceDraft
	];

	return {
		plants: seedPlants.map((seedPlant) => seedPlant.plant),
		lifespans: seedPlants.flatMap((seedPlant) => seedPlant.lifespans),
		geometryHistories: seedPlants.flatMap((seedPlant) => seedPlant.geometryHistories),
		geometries: seedPlants.flatMap((seedPlant) => seedPlant.geometries),
		locationHistories: seedPlants.flatMap((seedPlant) => seedPlant.locationHistories),
		locations: seedPlants.flatMap((seedPlant) => seedPlant.locations),
		observations: seedPlants.flatMap((seedPlant) => seedPlant.observations),
		draftBuckets: [
			{
				id: draftBucketId,
				gardenId: params.gardenId,
				name: 'Fall lettuce succession',
				creatorId: params.draftBucketCreatorId,
				committed: false
			}
		]
	};
}
