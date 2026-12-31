import type { Workspace } from "./model";
export interface WorkspaceRecord {
  workspace: Workspace;
  version: number;
}
export interface SnapshotSummary {
  id: string;
  createdAt: string;
  name: string;
}
