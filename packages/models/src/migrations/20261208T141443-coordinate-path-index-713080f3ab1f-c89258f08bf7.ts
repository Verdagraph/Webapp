import { migration as m, schema as s } from 'jazz-tools';

export default m.defineMigration({
	migrate: {
		coordinates: {
			pathIndex: m.add.int({ default: 0 })
		},

		geometries: {
			linesCoordinateIds: m.drop.array({ of: s.uuid(), backwardsDefault: [] })
		},

		geometryHistories: {
			geometryIds: m.drop.array({ of: s.uuid(), backwardsDefault: [] })
		},

		locationHistories: {
			locationIds: m.drop.array({ of: s.uuid(), backwardsDefault: [] })
		}
	},
	fromHash: '713080f3ab1f',
	toHash: 'c89258f08bf7',
	from: {
		coordinates: s.table(
			{
				gardenId: s.uuid(),
				geometryId: s.uuid().optional(),
				x: s.float(),
				y: s.float(),
				z: s.float().default(0)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometry: s.rel('geometries', 'geometryId')
			}
		),
		gardenMemberships: s.table(
			{
				gardenId: s.uuid(),
				userId: s.uuid(),
				role: s.enum('ADMIN', 'EDITOR', 'VIEWER'),
				inviterId: s.uuid().optional(),
				status: s.enum('CREATED', 'PENDING', 'ACCEPTED'),
				acceptedAt: s.timestamp().optional(),
				favorite: s.boolean().default(false)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				user: s.rel('profiles', 'userId'),
				inviter: s.rel('profiles', 'inviterId')
			}
		),
		gardens: s.table(
			{
				slug: s.string(),
				name: s.string(),
				visibility: s.enum('HIDDEN', 'UNLISTED', 'PUBLIC'),
				description: s.string().optional(),
				isActive: s.boolean().default(true),
				creatorId: s.uuid().optional(),
				adminIds: s.array(s.uuid()),
				editorIds: s.array(s.uuid()).default([]),
				viewerIds: s.array(s.uuid()).default([])
			},
			{
				creator: s.rel('profiles', 'creatorId'),
				memberships: s.reverse('gardenMemberships', 'garden')
			}
		),
		geometries: s.table(
			{
				gardenId: s.uuid(),
				geometryHistoryId: s.uuid().optional(),
				name: s.string().optional(),
				type: s.enum('RECTANGLE', 'POLYGON', 'ELLIPSE', 'LINES'),
				date: s.timestamp(),
				scaleFactor: s.float().default(1),
				rotation: s.float().default(0),
				rectangleLength: s.float().default(1),
				rectangleWidth: s.float().default(1),
				polygonNumSides: s.int().default(3),
				polygonRadius: s.float().default(1),
				ellipseLength: s.float().default(1),
				ellipseWidth: s.float().default(1),
				linesCoordinateIds: s.array(s.uuid()).default([]),
				linesClosed: s.boolean().default(true)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
				linesCoordinates: s.reverse('coordinates', 'geometry')
			}
		),
		geometryHistories: s.table(
			{
				gardenId: s.uuid(),
				geometryIds: s.array(s.uuid()).default([])
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometries: s.reverse('geometries', 'geometryHistory')
			}
		),
		locationHistories: s.table(
			{
				gardenId: s.uuid(),
				locationIds: s.array(s.uuid()).default([]),
				workspaceIds: s.array(s.uuid()).default([])
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				locations: s.reverse('locations', 'locationHistory')
			}
		),
		locations: s.table(
			{
				gardenId: s.uuid(),
				locationHistoryId: s.uuid().optional(),
				workspaceId: s.uuid(),
				x: s.float(),
				y: s.float(),
				z: s.float().default(0),
				date: s.timestamp()
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				workspace: s.rel('workspaces', 'workspaceId'),
				locationHistory: s.rel('locationHistories', 'locationHistoryId')
			}
		),
		profiles: s.table(
			{
				username: s.string()
			},
			{}
		),
		workspaces: s.table(
			{
				gardenId: s.uuid(),
				name: s.string(),
				slug: s.string(),
				description: s.string().default('')
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				locations: s.reverse('locations', 'workspace')
			}
		)
	},
	to: {
		coordinates: s.table(
			{
				gardenId: s.uuid(),
				geometryId: s.uuid().optional(),
				pathIndex: s.int(),
				x: s.float(),
				y: s.float(),
				z: s.float().default(0)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometry: s.rel('geometries', 'geometryId')
			}
		),
		gardenMemberships: s.table(
			{
				gardenId: s.uuid(),
				userId: s.uuid(),
				role: s.enum('ADMIN', 'EDITOR', 'VIEWER'),
				inviterId: s.uuid().optional(),
				status: s.enum('CREATED', 'PENDING', 'ACCEPTED'),
				acceptedAt: s.timestamp().optional(),
				favorite: s.boolean().default(false)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				user: s.rel('profiles', 'userId'),
				inviter: s.rel('profiles', 'inviterId')
			}
		),
		gardens: s.table(
			{
				slug: s.string(),
				name: s.string(),
				visibility: s.enum('HIDDEN', 'UNLISTED', 'PUBLIC'),
				description: s.string().optional(),
				isActive: s.boolean().default(true),
				creatorId: s.uuid().optional(),
				adminIds: s.array(s.uuid()),
				editorIds: s.array(s.uuid()).default([]),
				viewerIds: s.array(s.uuid()).default([])
			},
			{
				creator: s.rel('profiles', 'creatorId'),
				memberships: s.reverse('gardenMemberships', 'garden')
			}
		),
		geometries: s.table(
			{
				gardenId: s.uuid(),
				geometryHistoryId: s.uuid().optional(),
				name: s.string().optional(),
				type: s.enum('RECTANGLE', 'POLYGON', 'ELLIPSE', 'LINES'),
				date: s.timestamp(),
				scaleFactor: s.float().default(1),
				rotation: s.float().default(0),
				rectangleLength: s.float().default(1),
				rectangleWidth: s.float().default(1),
				polygonNumSides: s.int().default(3),
				polygonRadius: s.float().default(1),
				ellipseLength: s.float().default(1),
				ellipseWidth: s.float().default(1),
				linesClosed: s.boolean().default(true)
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
				linesCoordinates: s.reverse('coordinates', 'geometry')
			}
		),
		geometryHistories: s.table(
			{
				gardenId: s.uuid()
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				geometries: s.reverse('geometries', 'geometryHistory')
			}
		),
		locationHistories: s.table(
			{
				gardenId: s.uuid(),
				workspaceIds: s.array(s.uuid()).default([])
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				locations: s.reverse('locations', 'locationHistory')
			}
		),
		locations: s.table(
			{
				gardenId: s.uuid(),
				locationHistoryId: s.uuid().optional(),
				workspaceId: s.uuid(),
				x: s.float(),
				y: s.float(),
				z: s.float().default(0),
				date: s.timestamp()
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				workspace: s.rel('workspaces', 'workspaceId'),
				locationHistory: s.rel('locationHistories', 'locationHistoryId')
			}
		),
		profiles: s.table(
			{
				username: s.string()
			},
			{}
		),
		workspaces: s.table(
			{
				gardenId: s.uuid(),
				name: s.string(),
				slug: s.string(),
				description: s.string().default('')
			},
			{
				garden: s.rel('gardens', 'gardenId'),
				locations: s.reverse('locations', 'workspace')
			}
		)
	}
});
