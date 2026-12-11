
import "dotenv/config";

const { default: app } = await import("./app.js");
const { default: pool } = await import("./config/db.js");

app.locals.databaseProvider = () => pool;

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT);

server.on("listening", () => {
  console.log(`NexaCart server running on port ${PORT}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Cannot start NexaCart: port ${PORT} is already in use. Stop the existing server or choose another PORT.`);
  } else {
    console.error("NexaCart server failed to start:", error.message);
  }

  process.exitCode = 1;
});
