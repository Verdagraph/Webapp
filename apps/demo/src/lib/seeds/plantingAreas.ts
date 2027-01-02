import { seedUuid } from '@vdg-webapp/models';

import { addToDate } from '$lib/utils';

import { currentDay, earlyDate } from './dates';
import { gardenId } from './garden';
import { type SeedRows } from './types';
import { workspaceId } from './workspace';

export default function plantingAreasSeed(): SeedRows {
	return {
		plantingAreas: [
			{
				gardenId,
				name: 'Cedar 1',
				geometryId: seedUuid('rectangle1'),
				locationHistoryId: seedUuid('rectangle1'),
				description: ''
			},
			{
				gardenId,
				name: 'Cedar 2',
				geometryId: seedUuid('rectangle2'),
				locationHistoryId: seedUuid('rectangle2'),
				description: ''
			},
			{
				gardenId,
				name: 'Metal 1',
				geometryId: seedUuid('ellipse1'),
				locationHistoryId: seedUuid('ellipse1'),
				description: ''
			},
			{
				gardenId,
				name: 'Metal 2',
				geometryId: seedUuid('ellipse2'),
				locationHistoryId: seedUuid('ellipse2'),
				description: ''
			},
			{
				gardenId,
				name: 'Hexagonal Pot',
				geometryId: seedUuid('polygon1'),
				locationHistoryId: seedUuid('polygon1'),
				description: ''
			},
			{
				gardenId,
				name: 'Corner',
				geometryId: seedUuid('lines1'),
				locationHistoryId: seedUuid('lines1'),
				description: ''
			}
		],
		geometries: [
			{
				gardenId,
				id: seedUuid('rectangle1'),
				type: 'RECTANGLE',
				date: earlyDate,
				rectangleLength: 1,
				rectangleWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: seedUuid('rectangle2'),
				type: 'RECTANGLE',
				date: earlyDate,
				rectangleLength: 1,
				rectangleWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: seedUuid('ellipse1'),
				type: 'ELLIPSE',
				date: earlyDate,
				ellipseLength: 1,
				ellipseWidth: 1 + 1 / 2,
				rotation: 90
			},
			{
				gardenId,
				id: seedUuid('ellipse2'),
				type: 'ELLIPSE',
				date: earlyDate,
				ellipseLength: 1,
				ellipseWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: seedUuid('polygon1'),
				type: 'POLYGON',
				date: earlyDate,
				polygonNumSides: 6,
				polygonRadius: 1 / 4
			},
			{
				gardenId,
				id: seedUuid('lines1'),
				type: 'LINES',
				date: earlyDate,
				linesClosed: true
			}
		],
		coordinates: [
			{
				gardenId,
				id: seedUuid('lines1coord1'),
				geometryId: seedUuid('lines1'),
				pathIndex: 0,
				x: 0,
				y: 0
			},
			{
				gardenId,
				id: seedUuid('lines1coord2'),
				geometryId: seedUuid('lines1'),
				pathIndex: 1,
				x: 0,
				y: 1
			},
			{
				gardenId,
				id: seedUuid('lines1coord3'),
				geometryId: seedUuid('lines1'),
				pathIndex: 2,
				x: 1 / 2,
				y: 1
			},
			{
				gardenId,
				id: seedUuid('lines1coord4'),
				geometryId: seedUuid('lines1'),
				pathIndex: 3,
				x: 1 / 2,
				y: 1 / 2
			},
			{
				gardenId,
				id: seedUuid('lines1coord5'),
				geometryId: seedUuid('lines1'),
				pathIndex: 4,
				x: 1,
				y: 1 / 2
			},
			{
				gardenId,
				id: seedUuid('lines1coord6'),
				geometryId: seedUuid('lines1'),
				pathIndex: 5,
				x: 1,
				y: 0
			}
		],
		locationHistories: [
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('rectangle1')
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('rectangle2')
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('ellipse1')
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('ellipse2')
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('polygon1')
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: seedUuid('lines1')
			}
		],
		locations: [
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('rectangle1'),
				id: seedUuid('rectangle1pos1'),
				date: earlyDate,
				x: 1 + 1 / 2,
				y: 3 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('rectangle2'),
				id: seedUuid('rectangle2pos1'),
				date: earlyDate,
				x: 3,
				y: 3 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('ellipse1'),
				id: seedUuid('ellipse1pos1'),
				date: earlyDate,
				x: 5,
				y: 4 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('ellipse2'),
				id: seedUuid('ellipse2pos1'),
				date: earlyDate,
				x: 6 + 1 / 2,
				y: 3
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('polygon1'),
				id: seedUuid('polygon1pos1'),
				date: earlyDate,
				x: 4 + 1 / 2,
				y: 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('polygon1'),
				id: seedUuid('polygon1pos2'),
				date: addToDate(currentDay, -3),
				x: 4,
				y: 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('polygon1'),
				id: seedUuid('polygon1pos3'),
				date: addToDate(currentDay, 3),
				x: 6 + 1 / 2,
				y: 5
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: seedUuid('lines1'),
				id: seedUuid('lines1pos1'),
				date: earlyDate,
				x: 1,
				y: 1
			}
		]
	};
}
