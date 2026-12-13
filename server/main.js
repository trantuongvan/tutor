import express from "express";
import path from "node:path";
import { api } from "./routes.js";
const app = express();
app.disable("x-powered-by");
app.use("/api", api);
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 5173);
if (process.argv.includes("--dev")) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve("dist")));
  app.get("/{*page}", (_req, res) =>
    res.sendFile(path.resolve("dist/index.html")),
  );
}
const server = app.listen(port, host, () =>
  console.log("TutorConnect http://" + host + ":" + server.address().port),
);
