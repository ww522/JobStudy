import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync } from "node:fs";
const password = randomBytes(18).toString("base64url");
const salt = randomBytes(16).toString("hex");
const hash =
  "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
const lines = [
  "NODE_ENV=" + "development",
  "HOST=" + "127.0.0.1",
  "PORT=3100",
  "APP_BASE_PATH=" + "/",
  "PUBLIC_ORIGIN=" + "http://127.0.0.1:5173",
  "DB_HOST=" + "127.0.0.1",
  "DB_PORT=3306",
  "DB_NAME=jobstudy",
  "DB_USER=jobstudy",
  "DB_PASSWORD=" + randomBytes(24).toString("hex"),
  // Single quotes preserve literal $ through Docker Compose 2.27 env_file parsing.
  "APP_PASSWORD_HASH='" + hash + "'",
  "SESSION_SECRET=" + randomBytes(48).toString("hex"),
];
writeFileSync(".env", lines.join("\n") + "\n", { flag: "wx", mode: 0o600 });
console.log("已生成 .env，不会覆盖已有文件。请核对数据库地址、账号与口令。");
console.log("访问密码（请立即保存到密码管理器）：" + password);
