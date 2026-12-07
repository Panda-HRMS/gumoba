import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { DESIGN_GUIDE, validateSchema } from "@builder/schema";
import type { Ctx } from "../app";
import { tokenModel } from "../models/tokenModel";

type Call = (method: "GET" | "POST" | "PUT", url: string, body?: unknown) => Promise<{ status: number; data: any }>;

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const problem = (r: { status: number; data: any }) => {
  const e = r.data?.error ?? {};
  const details = Array.isArray(e.details) ? `\n${e.details.map((d: { path: string; message: string }) => `- ${d.path}: ${d.message}`).join("\n")}` : "";
  return { ...text(`${e.message ?? `Request failed (${r.status})`}${details}`), isError: true };
};

function buildServer(call: Call) {
  const server = new McpServer({ name: "mobile-builder", version: "0.1.0" });
  const appId = z.string().uuid().describe("App id from list_apps");

  server.registerTool(
    "get_design_guide",
    { title: "Design format", description: "Explains the JSON design format, every component, its props and the actions. Read this before writing a design." },
    async () => text(DESIGN_GUIDE),
  );

  server.registerTool("list_apps", { title: "List apps", description: "Lists the apps on this builder with id, name, version and publish state." }, async () => {
    const r = await call("GET", "/api/projects");
    if (r.status >= 400) return problem(r);
    return text(
      r.data.projects.map((p: any) => ({ id: p.id, name: p.name, slug: p.slug, version: p.version, published: Boolean(p.publishedAt), devices: p.target.deviceType })),
    );
  });

  server.registerTool(
    "create_app",
    { title: "Create app", description: "Creates a new app with an empty design.", inputSchema: { name: z.string().min(1).max(80) } },
    async ({ name }) => {
      const r = await call("POST", "/api/projects", { name });
      if (r.status >= 400) return problem(r);
      return text({ id: r.data.project.id, name: r.data.project.name, slug: r.data.project.slug });
    },
  );

  server.registerTool(
    "get_design",
    { title: "Get design", description: "Returns the current design JSON of an app.", inputSchema: { appId } },
    async ({ appId }) => {
      const r = await call("GET", `/api/projects/${appId}`);
      if (r.status >= 400) return problem(r);
      return text({ version: r.data.project.version, design: r.data.project.schema });
    },
  );

  server.registerTool(
    "validate_design",
    { title: "Validate design", description: "Checks a design without saving it. Returns the problems to fix.", inputSchema: { design: z.record(z.string(), z.unknown()) } },
    async ({ design }) => {
      const v = validateSchema(design);
      return text(v.ok ? "No problems found." : v.issues.map((i) => `- ${i.path || "app"}: ${i.message}`).join("\n"));
    },
  );

  server.registerTool(
    "save_design",
    {
      title: "Save design",
      description: "Replaces the whole design of an app. Send the complete design, not a fragment. The change is a draft until publish_app.",
      inputSchema: { appId, design: z.record(z.string(), z.unknown()) },
    },
    async ({ appId, design }) => {
      const r = await call("PUT", `/api/projects/${appId}`, { schema: design });
      if (r.status >= 400) return problem(r);
      return text({ saved: true, version: r.data.project.version, warnings: r.data.warnings });
    },
  );

  server.registerTool(
    "publish_app",
    { title: "Publish app", description: "Publishes the saved design so installed apps load it the next time they open.", inputSchema: { appId } },
    async ({ appId }) => {
      const r = await call("POST", `/api/projects/${appId}/publish`);
      if (r.status >= 400) return problem(r);
      return text({ published: true, version: r.data.project.version });
    },
  );

  server.registerTool(
    "start_build",
    {
      title: "Start Android build",
      description: "Queues an Android build. eas-cloud needs an Expo token and EAS project ID; gradle and local need the Android SDK on the worker.",
      inputSchema: {
        appId,
        profile: z.enum(["preview", "production", "development"]).default("preview").describe("preview = test APK, production = Play Store AAB"),
        mode: z.enum(["eas-cloud", "local", "gradle"]).default("eas-cloud"),
      },
    },
    async ({ appId, profile, mode }) => {
      const r = await call("POST", `/api/projects/${appId}/builds`, { platform: "android", profile, mode });
      if (r.status >= 400) return problem(r);
      return text({ buildId: r.data.build.id, status: r.data.build.status });
    },
  );

  server.registerTool(
    "get_build",
    { title: "Build status", description: "Returns a build's status, error and the last part of its log.", inputSchema: { buildId: z.string().uuid() } },
    async ({ buildId }) => {
      const [b, log] = await Promise.all([call("GET", `/api/builds/${buildId}`), call("GET", `/api/builds/${buildId}/log`)]);
      if (b.status >= 400) return problem(b);
      return text({
        status: b.data.build.status,
        errorCode: b.data.build.errorCode,
        download: b.data.build.artifactUrl ?? (b.data.build.hasArtifactFile ? "Ready. Download it from the Build tab in the panel." : null),
        logTail: typeof log.data === "string" ? log.data.slice(-4000) : "",
      });
    },
  );

  return server;
}

export const mcpController = ({ db }: Ctx) => {
  const tokens = tokenModel(db);

  const auth = async (req: FastifyRequest<{ Params: { token?: string } }>) => {
    const header = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const raw = req.params.token ?? header ?? "";
    return raw ? tokens.verify(raw) : undefined;
  };

  return {
    async handle(req: FastifyRequest<{ Params: { token?: string } }>, reply: FastifyReply) {
      const user = await auth(req);
      if (!user) {
        return reply.code(401).send({ jsonrpc: "2.0", error: { code: -32001, message: "Invalid or missing MCP token. Create one in Settings." }, id: null });
      }
      if (req.method !== "POST") {
        return reply.code(405).header("Allow", "POST").send({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
      }

      const app: FastifyInstance = req.server;
      const jwt = app.jwt.sign({ sub: user.userId, role: user.role }, { expiresIn: "5m" });
      const call: Call = async (method, url, body) => {
        const r = await app.inject({
          method,
          url,
          headers: { authorization: `Bearer ${jwt}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
          payload: body !== undefined ? JSON.stringify(body) : undefined,
        });
        let data: unknown = r.body;
        try {
          data = JSON.parse(r.body);
        } catch {}
        return { status: r.statusCode, data };
      };

      const server = buildServer(call);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      reply.hijack();
      reply.raw.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req.raw, reply.raw, req.body);
    },
  };
};
