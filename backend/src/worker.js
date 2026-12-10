import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";
import { createWorkerDatabase } from "./config/workerDb.js";

app.locals.databaseProvider = () =>
  createWorkerDatabase(() => env.HYPERDRIVE.connectionString);

app.locals.rateLimiterNamespace = env.RATE_LIMITER;

app.locals.isCloudflareWorker = true;

const server = app.listen(3000);

export default httpServerHandler(server);
export { RateLimiter } from "./config/rateLimiter.js";
