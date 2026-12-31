import { randomUUID } from "node:crypto";
import {
  createPool,
  type Pool,
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2/promise";
import { createWorkspace, type Workspace } from "../src/model";
import type { SnapshotSummary, WorkspaceRecord } from "../src/contracts";
import type { ServerConfig } from "./config";
import { HttpError } from "./errors";

interface WorkspaceRow extends RowDataPacket {
  workspace: Workspace;
  version: number;
}
export class WorkspaceRepository {
  constructor(public pool: Pool) {}
  async initialize() {
    await this.pool.execute(`CREATE TABLE IF NOT EXISTS jobstudy_workspaces (
      id TINYINT UNSIGNED PRIMARY KEY, workspace JSON NOT NULL, version INT UNSIGNED NOT NULL,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB`);
    await this.pool.execute(`CREATE TABLE IF NOT EXISTS jobstudy_snapshots (
      id CHAR(36) PRIMARY KEY, workspace JSON NOT NULL, name VARCHAR(255) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB`);
    await this.pool.execute(
      "INSERT IGNORE INTO jobstudy_workspaces (id, workspace, version) VALUES (1, ?, 1)",
      [JSON.stringify(createWorkspace(false))],
    );
  }
  async load(): Promise<WorkspaceRecord> {
    const [rows] = await this.pool.execute<WorkspaceRow[]>(
      "SELECT workspace, version FROM jobstudy_workspaces WHERE id = 1",
    );
    if (!rows[0]) throw new Error("工作区未初始化。");
    return { workspace: rows[0].workspace, version: rows[0].version };
  }
  async save(workspace: Workspace, version: number) {
    const [result] = await this.pool.execute<ResultSetHeader>(
      "UPDATE jobstudy_workspaces SET workspace = ?, version = version + 1 WHERE id = 1 AND version = ?",
      [JSON.stringify(workspace), version],
    );
    if (result.affectedRows !== 1)
      throw new HttpError(
        409,
        "服务器内容已被其他页面更新。请先导出当前内容，再重新加载服务器版本。",
      );
    return { version: version + 1 };
  }
  async replace(workspace: Workspace, version: number) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute<WorkspaceRow[]>(
        "SELECT workspace, version FROM jobstudy_workspaces WHERE id = 1 FOR UPDATE",
      );
      if (rows[0]?.version !== version)
        throw new HttpError(
          409,
          "服务器内容已更新，不能使用旧版本执行替换。请先重新加载。",
        );
      await connection.execute(
        "INSERT INTO jobstudy_snapshots (id, workspace, name) VALUES (?, ?, ?)",
        [
          randomUUID(),
          JSON.stringify(rows[0].workspace),
          rows[0].workspace.profile.name.slice(0, 255),
        ],
      );
      await connection.execute(
        "UPDATE jobstudy_workspaces SET workspace = ?, version = version + 1 WHERE id = 1",
        [JSON.stringify(workspace)],
      );
      await connection.commit();
      return { version: version + 1 };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  async listSnapshots(): Promise<SnapshotSummary[]> {
    const [rows] = await this.pool.execute<
      (RowDataPacket & { id: string; name: string; created_at: Date })[]
    >(
      "SELECT id, name, created_at FROM jobstudy_snapshots ORDER BY created_at DESC, id DESC",
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      createdAt: row.created_at.toISOString(),
    }));
  }
  async snapshot(id: string): Promise<Workspace> {
    const [rows] = await this.pool.execute<
      (RowDataPacket & { workspace: Workspace })[]
    >("SELECT workspace FROM jobstudy_snapshots WHERE id = ?", [id]);
    if (!rows[0]) throw new HttpError(404, "没有找到恢复快照。");
    return rows[0].workspace;
  }
}
export function createRepository(config: ServerConfig) {
  return new WorkspaceRepository(
    createPool({
      ...config.database,
      connectionLimit: 4,
      timezone: "Z",
      charset: "utf8mb4",
    }),
  );
}
