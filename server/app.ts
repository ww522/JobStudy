import express, { type ErrorRequestHandler } from "express";
import { resolve } from "node:path";
import { validateWorkspace } from "../src/backup";
import type { ServerConfig } from "./config";
import { sessions, passwordMatches } from "./auth";
import { HttpError } from "./errors";
import type { WorkspaceRepository } from "./repository";

export function createApp(
  config: ServerConfig,
  repository: WorkspaceRepository,
) {
  const app = express();
  app.disable("x-powered-by");
  const api = config.basePath + "api";
  const session = sessions(config);
  app.get(config.basePath + "health", (_req, res) => res.json({ ok: true }));
  app.use(api, (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(api, (req, _res, next) => {
    if (
      !["GET", "HEAD"].includes(req.method) &&
      req.get("Origin") !== config.origin
    )
      return next(new HttpError(403, "请求来源不匹配。"));
    next();
  });
  app.get(api + "/session", (req, res) =>
    res.json({ authenticated: session.valid(req.headers.cookie) }),
  );
  app.post(api + "/login", express.json({ limit: "8kb" }), (req, res) => {
    const password = req.body?.password;
    if (
      typeof password !== "string" ||
      password.length > 1024 ||
      !passwordMatches(password, config.passwordHash)
    )
      throw new HttpError(401, "访问密码不正确。");
    res
      .cookie("jobstudy_session", session.issue(), session.cookie)
      .json({ authenticated: true });
  });
  app.use(api, (req, _res, next) =>
    session.valid(req.headers.cookie)
      ? next()
      : next(new HttpError(401, "登录已失效，请重新输入访问密码。")),
  );
  app.post(api + "/logout", (_req, res) =>
    res.clearCookie("jobstudy_session", session.cookie).json({ ok: true }),
  );
  app.use(api, express.json({ limit: "16mb" }));
  app.get(api + "/workspace", async (_req, res) =>
    res.json(await repository.load()),
  );
  const workspaceInput = (body: unknown) => {
    const value = body as
      { workspace?: unknown; version?: unknown } | undefined;
    if (
      !value ||
      !Number.isSafeInteger(value.version) ||
      (value.version as number) < 1
    )
      throw new HttpError(400, "工作区版本无效。");
    try {
      validateWorkspace(value.workspace);
    } catch (error) {
      throw new HttpError(400, (error as Error).message);
    }
    return { workspace: value.workspace, version: value.version as number };
  };
  app.put(api + "/workspace", async (req, res) => {
    const input = workspaceInput(req.body);
    res.json(await repository.save(input.workspace, input.version));
  });
  app.post(api + "/workspace/replace", async (req, res) => {
    const input = workspaceInput(req.body);
    res.json(await repository.replace(input.workspace, input.version));
  });
  app.get(api + "/snapshots", async (_req, res) =>
    res.json(await repository.listSnapshots()),
  );
  app.get(api + "/snapshots/:id", async (req, res) => {
    if (typeof req.params.id !== "string")
      throw new HttpError(400, "快照标识无效。");
    res.json({ workspace: await repository.snapshot(req.params.id) });
  });
  app.use(api, (_req, _res, next) => next(new HttpError(404, "接口不存在。")));
  app.use(
    config.basePath,
    express.static(resolve("dist"), {
      index: "index.html",
      etag: true,
      setHeaders: (res) => res.set("Cache-Control", "no-cache"),
    }),
  );
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    if (error.type === "entity.too.large") {
      res
        .status(413)
        .json({ message: "内容超过 16MB，请减少图片或压缩后再保存。" });
      return;
    }
    if (error instanceof SyntaxError && "body" in error) {
      res.status(400).json({ message: "请求内容不是有效 JSON。" });
      return;
    }
    console.error("API 请求失败", error.code ?? error.name);
    res
      .status(503)
      .json({ message: "服务器暂时无法保存或读取数据，请稍后重试。" });
  };
  app.use(errors);
  return app;
}
