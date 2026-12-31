import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { ServerConfig } from "./config";

export function hashPassword(password: string) {
  if (password.length < 12) throw new Error("访问密码至少 12 个字符。");
  const salt = randomBytes(16).toString("hex");
  return (
    "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex")
  );
}
export function passwordMatches(password: string, hash: string) {
  const [, salt, expected] = hash.split("$");
  return timingSafeEqual(
    scryptSync(password, salt, 64),
    Buffer.from(expected, "hex"),
  );
}
export function sessions(config: ServerConfig) {
  const sign = (expires: string) =>
    createHmac("sha256", config.sessionSecret)
      .update(expires + ":" + config.passwordHash)
      .digest("base64url");
  return {
    issue: () => {
      const expires = String(Date.now() + 12 * 60 * 60 * 1000);
      return expires + "." + sign(expires);
    },
    valid: (cookie: string | undefined) => {
      const token = cookie
        ?.split(";")
        .map((value) => value.trim())
        .find((value) => value.startsWith("jobstudy_session="))
        ?.slice("jobstudy_session=".length);
      if (!token || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
      const [expires, signature] = token.split(".");
      return (
        Number(expires) > Date.now() &&
        timingSafeEqual(Buffer.from(signature), Buffer.from(sign(expires)))
      );
    },
    cookie: {
      httpOnly: true,
      secure: config.origin.startsWith("https:"),
      sameSite: "strict" as const,
      path: config.basePath,
      maxAge: 12 * 60 * 60 * 1000,
    },
  };
}
