import { createApp } from "./app";
import { readConfig } from "./config";
import { createRepository } from "./repository";
const config = readConfig();
const repository = createRepository(config);
await repository.initialize();
const server = createApp(config, repository).listen(
  config.port,
  config.host,
  () => console.log("JobStudy server listening on port " + config.port),
);
const stop = () =>
  server.close(() => {
    void repository.pool.end();
  });
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
