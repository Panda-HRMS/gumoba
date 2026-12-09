import type { FastifyPluginAsync } from "fastify";
import type { Ctx } from "../app";
import { authController } from "../controllers/authController";
import { buildController } from "../controllers/buildController";
import { dashboardController } from "../controllers/dashboardController";
import { projectController } from "../controllers/projectController";
import { settingController } from "../controllers/settingController";
import { systemController } from "../controllers/systemController";
import { assetController } from "../controllers/assetController";
import { dataController } from "../controllers/dataController";
import { mcpController } from "../controllers/mcpController";
import { tokenController } from "../controllers/tokenController";
import { toolController } from "../controllers/toolController";
import { requireAdmin, requireAuth, requireEditor } from "../middleware/auth";

export const registerRoutes =
  (ctx: Ctx): FastifyPluginAsync =>
  async (r) => {
    const auth = authController(ctx);
    const project = projectController(ctx);
    const build = buildController(ctx);
    const setting = settingController(ctx);
    const dashboard = dashboardController(ctx);
    const system = systemController(ctx);
    const tokens = tokenController(ctx);
    const mcp = mcpController(ctx);
    const tools = toolController();
    const assets = assetController(ctx);
    const data = dataController(ctx);

    r.get("/auth/status", auth.status);
    r.post("/auth/setup", auth.setup);
    r.post("/auth/login", auth.login);
    r.get("/auth/me", { preHandler: requireAuth }, auth.me);

    r.get("/public/apps/:slug", project.runtime as never);

    r.get("/system", { preHandler: requireAuth }, system.info);
    r.get("/system/worker", { preHandler: requireAuth }, system.worker);
    r.put("/system/worker/android-sdk", { preHandler: requireAdmin }, system.setAndroidSdk);
    r.get("/dashboard", { preHandler: requireAuth }, dashboard.get);

    r.get("/projects", { preHandler: requireAuth }, project.list);
    r.post("/projects", { preHandler: requireEditor }, project.create);
    r.get("/projects/:id", { preHandler: requireAuth }, project.get as never);
    r.put("/projects/:id", { preHandler: requireEditor }, project.update as never);
    r.delete("/projects/:id", { preHandler: requireEditor }, project.remove as never);
    r.post("/projects/:id/publish", { preHandler: requireEditor }, project.publish as never);
    r.get("/projects/:id/permissions", { preHandler: requireAuth }, project.permissions as never);

    r.get("/projects/:id/builds", { preHandler: requireAuth }, build.list as never);
    r.post("/projects/:id/builds", { preHandler: requireEditor }, build.create as never);
    r.get("/builds/:id", { preHandler: requireAuth }, build.get as never);
    r.get("/builds/:id/log", { preHandler: requireAuth }, build.log as never);
    r.get("/builds/:id/log/stream", { preHandler: requireAuth }, build.logStream as never);
    r.get("/projects/:id/builds/stream", { preHandler: requireAuth }, build.projectStream as never);
    r.post("/builds/:id/cancel", { preHandler: requireEditor }, build.cancel as never);
    r.post("/builds/:id/download-link", { preHandler: requireAuth }, build.downloadLink as never);
    r.get("/builds/:id/download", build.download as never);

    r.post("/tools/http-test", { preHandler: requireAuth }, tools.httpTest);

    // Built-in data API. Apps authenticate with the app's data key (X-Api-Key), not a user token.
    const small = { bodyLimit: 64 * 1024 };
    r.get("/data/:slug/:collection", data.list as never);
    r.post("/data/:slug/:collection", small, data.create as never);
    r.get("/data/:slug/:collection/:id", data.get as never);
    r.put("/data/:slug/:collection/:id", small, data.replace as never);
    r.patch("/data/:slug/:collection/:id", small, data.patch as never);
    r.delete("/data/:slug/:collection/:id", data.remove as never);
    r.get("/projects/:id/data", { preHandler: requireAuth }, data.overview as never);
    r.post("/projects/:id/data/key", { preHandler: requireAdmin }, data.rotateKey as never);
    r.get("/projects/:id/data/:collection", { preHandler: requireAuth }, data.adminList as never);
    r.delete("/projects/:id/data/:collection", { preHandler: requireAdmin }, data.adminClear as never);
    r.delete("/projects/:id/data/:collection/:rid", { preHandler: requireAuth }, data.adminRemove as never);

    r.get("/projects/:id/assets", { preHandler: requireAuth }, assets.list as never);
    r.get("/projects/:id/assets/:kind", { preHandler: requireAuth }, assets.get as never);
    r.put("/projects/:id/assets/:kind", { preHandler: requireAuth, bodyLimit: 4 * 1024 * 1024 }, assets.put as never);
    r.delete("/projects/:id/assets/:kind", { preHandler: requireAuth }, assets.remove as never);

    r.get("/tokens", { preHandler: requireAdmin }, tokens.list);
    r.post("/tokens", { preHandler: requireAdmin }, tokens.create);
    r.delete("/tokens/:id", { preHandler: requireAdmin }, tokens.remove as never);

    r.route({ method: ["GET", "POST", "DELETE"], url: "/mcp", handler: mcp.handle as never });
    r.route({ method: ["GET", "POST", "DELETE"], url: "/mcp/t/:token", handler: mcp.handle as never });

    r.get("/settings", { preHandler: requireAdmin }, setting.list);
    r.put("/settings/:key", { preHandler: requireAdmin }, setting.set as never);
    r.delete("/settings/:key", { preHandler: requireAdmin }, setting.remove as never);
  };
