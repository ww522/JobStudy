import { api } from "./api";
import type { WorkspaceRecord, SnapshotSummary } from "./contracts";
import type { Workspace } from "./model";
let version: number | undefined;
export async function loadWorkspace(): Promise<Workspace> {
  const result = await api<WorkspaceRecord>("workspace");
  version = result.version;
  return result.workspace;
}
export async function saveWorkspace(workspace: Workspace) {
  const result = await api<{ version: number }>("workspace", "PUT", {
    workspace,
    version,
  });
  version = result.version;
}
export async function replaceWorkspace(workspace: Workspace) {
  const result = await api<{ version: number }>("workspace/replace", "POST", {
    workspace,
    version,
  });
  version = result.version;
}
export const listSnapshots = () => api<SnapshotSummary[]>("snapshots");
export async function loadSnapshot(id: string): Promise<Workspace> {
  return (
    await api<{ workspace: Workspace }>("snapshots/" + encodeURIComponent(id))
  ).workspace;
}
