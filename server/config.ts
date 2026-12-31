export interface ServerConfig {
  port: number;
  host: string;
  basePath: string;
  origin: string;
  passwordHash: string;
  sessionSecret: string;
  database: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
}
export function readConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error("缺少配置：" + name);
    return value;
  };
  const origin = new URL(required("PUBLIC_ORIGIN"));
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    origin.pathname !== "/" ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash
  )
    throw new Error("PUBLIC_ORIGIN 必须是站点来源，不包含路径。");
  if (env.NODE_ENV === "production" && origin.protocol !== "https:")
    throw new Error("生产环境必须使用 HTTPS。");
  const basePath = env.APP_BASE_PATH ?? "/jobstudy/";
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(basePath))
    throw new Error("APP_BASE_PATH 必须以 / 开头和结尾。");
  const passwordHash = required("APP_PASSWORD_HASH");
  if (!/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(passwordHash))
    throw new Error("APP_PASSWORD_HASH 格式错误，请使用密码生成命令。");
  const sessionSecret = required("SESSION_SECRET");
  if (sessionSecret.length < 32)
    throw new Error("SESSION_SECRET 至少 32 个字符。");
  const database = required("DB_NAME");
  if (!/^[a-zA-Z0-9_]+$/.test(database)) throw new Error("DB_NAME 格式错误。");
  return {
    port: Number(env.PORT ?? 3100),
    host: env.HOST ?? "127.0.0.1",
    basePath,
    origin: origin.origin,
    passwordHash,
    sessionSecret,
    database: {
      host: env.DB_HOST ?? "127.0.0.1",
      port: Number(env.DB_PORT ?? 3306),
      user: required("DB_USER"),
      password: required("DB_PASSWORD"),
      database,
    },
  };
}
