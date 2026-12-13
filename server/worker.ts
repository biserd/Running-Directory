import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import express, {
  type NextFunction,
  type Request as ExpressRequest,
  type Response as ExpressResponse,
} from "express";
import session from "express-session";
import { createServer } from "node:http";
import { D1SessionStore } from "./d1-session-store";
import { registerRoutes } from "./routes";
import { registerSEORoutes } from "./seo";
import { registerAgentDiscoveryRoutes } from "./agent-discovery";
import { createRaceMcp } from "./race-mcp";
import { setupWorkerSSR } from "./ssr-render";
import { distributionStorage } from "./storage";
import { canonicalCity, privatePath } from "./web-policy";

const APP_PORT = 8787;
const app = express();
const server = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

declare module "express-session" {
  interface SessionData {
    userId?: number;
  }
}

app.set("trust proxy", 1);
app.use((req, res, next) => {
  const city = canonicalCity(req.path);
  if (city) {
    const suffix = new URL(req.originalUrl, "https://running.services").search;
    return res.redirect(301, "https://running.services" + city + suffix);
  }
  if (req.hostname.toLowerCase() === "www.running.services") {
    return res.redirect(301, `https://running.services${req.originalUrl}`);
  }
  if (req.hostname !== "running.services" || privatePath(req.path) ||
      /[?&](lat|lng|lon|zip|radius|near|ids)=/i.test(req.originalUrl)) {
    res.set("X-Robots-Tag", "noindex, nofollow");
  }
  res.set("Referrer-Policy", "strict-origin");
  next();
});
app.use(
  express.json({
    verify: (req, _res, buffer) => {
      req.rawBody = buffer;
    },
  }),
);
app.use(express.urlencoded({ extended: false }));
app.use(
  session({
    store: new D1SessionStore(env.DB),
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true,
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    },
  }),
);

app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/api")) {
      console.log(JSON.stringify({
        event: "http_request",
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      }));
    }
  });
  next();
});

app.get("/best/this-weekend", (req, res) => {
  res.redirect(301, `/this-weekend${new URL(req.originalUrl, "https://running.services").search}`);
});

app.use((req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
  const path = req.path;
  if (path.length > 1 && path.endsWith("/") && !path.startsWith("/api/")) {
    const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    return res.redirect(301, path.slice(0, -1) + query);
  }
  next();
});

app.get("/organizers", (_req, res) => res.redirect(301, "/for-organizers"));

registerAgentDiscoveryRoutes(app);
registerSEORoutes(app);
await registerRoutes(server, app);

app.use(async (req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
  if (!req.path.includes(".")) {
    return next();
  }
  try {
    const asset = await env.ASSETS.fetch(
      new Request(new URL(req.originalUrl, `https://${req.headers.host || "running.services"}`)),
    );
    if (asset.status === 404) {
      return next();
    }
    res.status(asset.status);
    asset.headers.forEach((value, key) => res.setHeader(key, value));
    const body = Buffer.from(await asset.arrayBuffer());
    return res.end(body);
  } catch (error) {
    return next(error);
  }
});

setupWorkerSSR(app);

app.use((error: unknown, _req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
  console.error("Unhandled request error:", error);
  if (res.headersSent) {
    return next(error);
  }
  return res.status(500).json({ message: "Internal Server Error" });
});

server.listen(APP_PORT);
const nodeHandler = httpServerHandler({ port: APP_PORT });
const raceMcp = createRaceMcp((filters) => distributionStorage.getRacesAdvanced(filters));

export default {
  fetch(request, workerEnv, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/mcp" && url.hostname !== "www.running.services") {
      return raceMcp(request, workerEnv.RACE_MCP_RATE_LIMITER);
    }
    return nodeHandler.fetch!(request, workerEnv, ctx);
  },

  scheduled(
    controller: ScheduledController,
    workerEnv: Env,
    ctx: ExecutionContext,
  ): void {
    if (controller.cron === "7,22,37,52 * * * *") {
      ctx.waitUntil(
        import("./ingestion/scheduled")
          .then(({ runScheduledImport }) => runScheduledImport(workerEnv, controller.scheduledTime))
          .then(result => console.log(JSON.stringify({ event: "runsignup_import", ...result })))
          .catch(() => { throw new Error("RunSignup import failed, cursor retained"); }),
      );
      return;
    }
    if (controller.cron !== "0 * * * *") return;
    ctx.waitUntil(
      import("./alerts/scheduler")
        .then(({ runAlertDispatch }) => runAlertDispatch())
        .then((result) => console.log(JSON.stringify({ event: "alert_dispatch", ...result })))
        .catch((error) => console.error("Scheduled alert dispatch failed:", error)),
    );
  },
} satisfies ExportedHandler<Env>;
