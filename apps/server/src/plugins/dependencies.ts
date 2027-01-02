import { diContainer } from '@fastify/awilix';
import { fastifyAwilixPlugin } from '@fastify/awilix';
import { Lifetime, asClass, asValue } from 'awilix';
import EmailSender from 'common/emails/sender.js';
import { FastifyInstance } from 'fastify';
import type { Db } from 'jazz-tools/backend';
import { UserRepository } from 'users/repository.js';

import { Account } from '@vdg-webapp/models';

/** Declares the types of dependencies available. */
declare module '@fastify/awilix' {
	interface Cradle {
		jazzDb: Db;
		userRepo: UserRepository;
		emailSender: EmailSender;
	}
	interface RequestCradle {
		client: Account | null;
	}
}

/**
 * Registers the container. The database is resolved asynchronously, because the
 * backend client opens its store on first use: see `backendDb`.
 * @param app The Fastify instance.
 * @param jazzDb The database carrying backend authority.
 */
export const registerDiContainer = (app: FastifyInstance, jazzDb: Db) => {
	/** Register the plugin. */
	app.register(fastifyAwilixPlugin);

	/** Register all dependencies. */

	/** The database, with backend authority. */
	diContainer.register({
		jazzDb: asValue(jazzDb)
	});

	/** Email. */
	diContainer.register({
		emailSender: asClass(EmailSender, {
			lifetime: Lifetime.SINGLETON
		})
	});

	/** Repos. */
	diContainer.register({
		userRepo: asClass(UserRepository, {
			lifetime: Lifetime.SINGLETON
		})
	});
};
