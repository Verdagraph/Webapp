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
				geometryId: 'rectangle1',
				locationHistoryId: 'rectangle1',
				description: ''
			},
			{
				gardenId,
				name: 'Cedar 2',
				geometryId: 'rectangle2',
				locationHistoryId: 'rectangle2',
				description: ''
			},
			{
				gardenId,
				name: 'Metal 1',
				geometryId: 'ellipse1',
				locationHistoryId: 'ellipse1',
				description: ''
			},
			{
				gardenId,
				name: 'Metal 2',
				geometryId: 'ellipse2',
				locationHistoryId: 'ellipse2',
				description: ''
			},
			{
				gardenId,
				name: 'Hexagonal Pot',
				geometryId: 'polygon1',
				locationHistoryId: 'polygon1',
				description: ''
			},
			{
				gardenId,
				name: 'Corner',
				geometryId: 'lines1',
				locationHistoryId: 'lines1',
				description: ''
			}
		],
		geometries: [
			{
				gardenId,
				id: 'rectangle1',
				type: 'RECTANGLE',
				date: earlyDate,
				rectangleLength: 1,
				rectangleWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: 'rectangle2',
				type: 'RECTANGLE',
				date: earlyDate,
				rectangleLength: 1,
				rectangleWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: 'ellipse1',
				type: 'ELLIPSE',
				date: earlyDate,
				ellipseLength: 1,
				ellipseWidth: 1 + 1 / 2,
				rotation: 90
			},
			{
				gardenId,
				id: 'ellipse2',
				type: 'ELLIPSE',
				date: earlyDate,
				ellipseLength: 1,
				ellipseWidth: 1 + 1 / 2
			},
			{
				gardenId,
				id: 'polygon1',
				type: 'POLYGON',
				date: earlyDate,
				polygonNumSides: 6,
				polygonRadius: 1 / 4
			},
			{
				gardenId,
				id: 'lines1',
				type: 'LINES',
				date: earlyDate,
				linesClosed: true
			}
		],
		coordinates: [
			{
				gardenId,
				id: 'lines1coord1',
				geometryId: 'lines1',
				pathIndex: 0,
				x: 0,
				y: 0
			},
			{
				gardenId,
				id: 'lines1coord2',
				geometryId: 'lines1',
				pathIndex: 1,
				x: 0,
				y: 1
			},
			{
				gardenId,
				id: 'lines1coord3',
				geometryId: 'lines1',
				pathIndex: 2,
				x: 1 / 2,
				y: 1
			},
			{
				gardenId,
				id: 'lines1coord4',
				geometryId: 'lines1',
				pathIndex: 3,
				x: 1 / 2,
				y: 1 / 2
			},
			{
				gardenId,
				id: 'lines1coord5',
				geometryId: 'lines1',
				pathIndex: 4,
				x: 1,
				y: 1 / 2
			},
			{
				gardenId,
				id: 'lines1coord6',
				geometryId: 'lines1',
				pathIndex: 5,
				x: 1,
				y: 0
			}
		],
		locationHistories: [
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'rectangle1'
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'rectangle2'
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'ellipse1'
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'ellipse2'
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'polygon1'
			},
			{
				gardenId,
				workspaceIds: [workspaceId],
				id: 'lines1'
			}
		],
		locations: [
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'rectangle1',
				id: 'rectangle1pos1',
				date: earlyDate,
				x: 1 + 1 / 2,
				y: 3 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'rectangle2',
				id: 'rectangle2pos1',
				date: earlyDate,
				x: 3,
				y: 3 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'ellipse1',
				id: 'ellipse1pos1',
				date: earlyDate,
				x: 5,
				y: 4 + 1 / 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'ellipse2',
				id: 'ellipse2pos1',
				date: earlyDate,
				x: 6 + 1 / 2,
				y: 3
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'polygon1',
				id: 'polygon1pos1',
				date: earlyDate,
				x: 4 + 1 / 2,
				y: 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'polygon1',
				id: 'polygon1pos2',
				date: addToDate(currentDay, -3),
				x: 4,
				y: 2
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'polygon1',
				id: 'polygon1pos3',
				date: addToDate(currentDay, 3),
				x: 6 + 1 / 2,
				y: 5
			},
			{
				gardenId,
				workspaceId,
				locationHistoryId: 'lines1',
				id: 'lines1pos1',
				date: earlyDate,
				x: 1,
				y: 1
			}
		]
	};
}
