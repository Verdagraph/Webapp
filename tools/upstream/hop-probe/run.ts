import { startTestJazz } from 'jazz-tools/testing';
import { readFileSync } from 'node:fs';
import { app } from './jazz.generated.js';

const permissions = JSON.parse(
	readFileSync(new URL('./jazz.permissions.json', import.meta.url), 'utf8')
);

async function main() {
	const testJazz = await startTestJazz({ app, permissions });
	const client = await testJazz.jazz.createClient();
	const backend = client.db;

	const adminId = await testJazz.jazz.createAccountFor('admin');
	const outsiderId = await testJazz.jazz.createAccountFor('outsider');

	const team = backend.insert(app.teams, { adminIds: [adminId], label: 'T' }).value;
	const folder = backend.insert(app.folders, { teamId: team.id, name: 'F' }).value;
	await backend.insert(app.notes, { folderId: folder.id, body: 'secret' }).wait({
		tier: 'global'
	});

	async function dbFor(userId: string) {
		const session = await testJazz.jazz.sessionFor(
			new Request(testJazz.url, {
				headers: { Authorization: `Bearer ${testJazz.bearer(userId)}` }
			})
		);
		return await client.forUser(session!);
	}

	const adminFolders = await (await dbFor('admin')).all(app.folders);
	const outsiderFolders = await (await dbFor('outsider')).all(app.folders);
	console.log('CONTROL, no hop -- admin sees folders:', adminFolders.length, '(want 1)');
	console.log('CONTROL, no hop -- outsider sees folders:', outsiderFolders.length, '(want 0)');

	const adminRows = await (await dbFor('admin')).all(app.notes);
	const outsiderRows = await (await dbFor('outsider')).all(app.notes);

	console.log('admin (in adminIds across the hop) sees:', adminRows.length, '(want 1)');
	console.log('outsider sees:', outsiderRows.length, '(want 0)');
	const works = adminRows.length === 1 && outsiderRows.length === 0;
	console.log(works ? 'RESULT: contains DOES evaluate across .hop()' : 'RESULT: still broken');
	
	process.exit(works ? 0 : 1);
}
main().catch((error) => {
	console.error('threw:', error.message);
	process.exit(2);
});
