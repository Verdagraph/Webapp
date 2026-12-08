import { z } from 'zod';

import * as AnnualLifeCycle from './annualLifeCycle/index.js';
import * as Classification from './classification/index.js';
import * as Companions from './companions/index.js';
import * as Display from './display/index.js';
import * as Ecology from './ecology/index.js';
import * as Flowering from './flowering/index.js';
import * as ExpectedGeometry from './geometry/index.js';
import * as Germination from './germination/index.js';
import * as Harvest from './harvest/index.js';
import * as Interplanting from './interplanting/index.js';
import * as Origin from './origin/index.js';
import * as Resistance from './resistance/index.js';
import * as Seed from './seed/index.js';
import * as Size from './size/index.js';
import * as Soil from './soil/index.js';
import * as Sowing from './sowing/index.js';
import * as SowingWindows from './sowingWindows/index.js';
import * as WebResources from './webResources/index.js';

export * from './convert.js';
export * from './range.js';

export const attributesSchemas = {
	...AnnualLifeCycle.fields,
	...Display.fields,
	...ExpectedGeometry.fields,
	...Origin.fields,
	...Sowing.fields,
	...SowingWindows.fields,
	...Interplanting.fields,
	...Germination.fields,
	...Soil.fields,
	...Seed.fields,
	...Classification.fields,
	...Size.fields,
	...Ecology.fields,
	...Companions.fields,
	...Resistance.fields,
	...Harvest.fields,
	...Flowering.fields,
	...WebResources.fields
};

export const CultivarAttributesUpdateCommandSchema = z
	.object({
		annualLifeCycle: AnnualLifeCycle.AnnualLifecycleUpdateCommandSchema.optional(),
		origin: Origin.OriginUpdateCommandSchema.optional(),
		sowingWindows: SowingWindows.SowingWindowsUpdateCommandSchema.optional(),
		sowing: Sowing.SowingUpdateCommandSchema.optional(),
		interplanting: Interplanting.InterplantingUpdateCommandSchema.optional(),
		germination: Germination.GerminationUpdateCommandSchema.optional(),
		soil: Soil.SoilUpdateCommandSchema.optional(),
		seed: Seed.SeedUpdateCommandSchema.optional(),
		classification: Classification.ClassificationUpdateCommandSchema.optional(),
		size: Size.SizeUpdateCommandSchema.optional(),
		ecology: Ecology.EcologyUpdateCommandSchema.optional(),
		companions: Companions.CompanionsUpdateCommandSchema.optional(),
		resistance: Resistance.ResistanceUpdateCommandSchema.optional(),
		harvest: Harvest.HarvestUpdateCommandSchema.optional(),
		flowering: Flowering.FloweringUpdateCommandSchema.optional(),
		displayColor: Display.DisplayUpdateCommandSchema.optional(),
		expectedGeometry: ExpectedGeometry.ExpectedGeometryUpdateCommandSchema.optional(),
		webResources: WebResources.WebResourceUpdateCommandSchema.optional()
	})
	.describe('Contains all cultivar attributes');
export type CultivarAttributesUpdateCommand = z.infer<
	typeof CultivarAttributesUpdateCommandSchema
>;

/**
 * The attributes as stored. Attributes live in a JSON column, so the stored
 * shape is exactly the shape a command carries, and this is the one source of
 * truth for both.
 */
export type CultivarAttributes = CultivarAttributesUpdateCommand;
