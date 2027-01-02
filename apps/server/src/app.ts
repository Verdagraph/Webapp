import { fromNodeHeaders } from 'better-auth/node';
import env from 'env.js';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { auth } from './auth/auth.js';
import { backendDb, jazz } from './jazz.js';
import {
	registerAuth,
	registerCookies,
	registerCors,
	registerDiContainer,
	registerErrorHandler,
	registerOpenapi,
	registerRouters
} from './plugins/index.js';

/** Jazz answers everything under here; nothing else may claim the path. */
const JAZZ_BASE_PATH = '/jazz';

/** Better Auth answers everything under here, and parses its own bodies. */
const AUTH_BASE_PATH = '/api/auth';

export const buildApp = async () => {
	const app = Fastify({ logger: true });

	/**
	 * Jazz owns everything under its base path and answers with the raw Node
	 * request and response, so it is registered before the body parsers and
	 * route handlers below and never sees a parsed body.
	 */
	app.addContentTypeParser(
		'application/json',
		{ parseAs: 'buffer' },
		(request, body, done) => {
			if (
				request.url.startsWith(JAZZ_BASE_PATH) ||
				request.url.startsWith(AUTH_BASE_PATH)
			) {
				done(null, body);
				return;
			}
			try {
				done(null, JSON.parse(body.toString() || '{}'));
			} catch (error) {
				done(error as Error, undefined);
			}
		}
	);
	app.all(`${JAZZ_BASE_PATH}/*`, (request, reply) => {
		/**
		 * Jazz writes to the raw response itself, so Fastify is told to stop
		 * managing this one. Without the hijack it sends its own reply and every
		 * request under the base path answers 404.
		 */
		reply.hijack();
		jazz.nodeHandler(request.raw, reply.raw);
	});

	app.all(`${AUTH_BASE_PATH}/*`, async (request, reply) => {
		const response = await auth.handler(
			new Request(new URL(request.url, env.CLIENT_BASE_URL), {
				method: request.method,
				headers: fromNodeHeaders(request.headers),
				body: request.body as Buffer<ArrayBuffer> | undefined
			})
		);
		reply.code(response.status);
		response.headers.forEach((value, name) => reply.header(name, value));
		return reply.send(response.body ? await response.text() : null);
	});

	/** Basic middlewares. */
	registerCors(app);
	registerCookies(app);

	/** Dependency injection. */
	registerDiContainer(app, await backendDb());

	/** Error handling. */
	registerErrorHandler(app);

	/** Authentication support. */
	registerAuth(app);

	/** ZOD request body handling. */
	app.setValidatorCompiler(validatorCompiler);
	app.setSerializerCompiler(serializerCompiler);

	/** OpenAPI schema. */
	registerOpenapi(app);

	/** Register routes */
	registerRouters(app);

	return app;
};

const startServer = async () => {
	const app = await buildApp();
	try {
		await app.listen({ port: env.APP_PORT, host: env.APP_HOST });
		/** Browsers sync over a socket, which Fastify's own server carries. */
		await jazz.attach(app.server);
	} catch (err) {
		app.log.error(err);
		process.exit(1);
	}
};

startServer();
