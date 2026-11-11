import { z } from 'zod';

/** Field specifications. */
const colorSchema = z.string().describe('May be a hex value');
const fields = {
	displayFillSchema: colorSchema.describe(
		'Fills the cultivar in the layout and calendar. May be a hex value'
	),
	displayOutlineSchema: colorSchema.describe(
		'Outlines the cultivar. Derived from the fill when not set. May be a hex value'
	),
	displayTextSchema: colorSchema.describe(
		'Colors text drawn over the fill. Chosen for contrast when not set. May be a hex value'
	)
};
export { fields };

/** Update command. */
export const DisplayUpdateCommandSchema = z.object({
	fill: fields.displayFillSchema.optional(),
	outline: fields.displayOutlineSchema.optional(),
	text: fields.displayTextSchema.optional()
});
export type DisplayUpdateCommand = z.infer<typeof DisplayUpdateCommandSchema>;
