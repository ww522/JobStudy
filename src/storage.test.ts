import { afterEach, expect, it, vi } from "vitest";
import { createWorkspace } from "./model";
import {
  loadWorkspace,
  saveWorkspace,
  replaceWorkspace,
  listSnapshots,
  loadSnapshot,
} from "./storage";
afterEach(() => vi.unstubAllGlobals());
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
it("使用服务器版本保存，冲突不偷偷获取新版本覆盖", async () => {
  const workspace = createWorkspace();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response({ workspace, version: 4 }))
    .mockResolvedValueOnce(response({ version: 5 }))
    .mockResolvedValueOnce(response({ message: "版本冲突" }, 409))
    .mockResolvedValueOnce(response({ version: 6 }));
  vi.stubGlobal("fetch", fetch);
  expect(await loadWorkspace()).toEqual(workspace);
  await saveWorkspace(workspace);
  expect(JSON.parse(fetch.mock.calls[1][1].body).version).toBe(4);
  await expect(saveWorkspace(workspace)).rejects.toThrow("版本冲突");
  await replaceWorkspace(workspace);
  expect(JSON.parse(fetch.mock.calls[3][1].body).version).toBe(5);
});
it("读取失败明确报错，不返回空工作区", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
  await expect(loadWorkspace()).rejects.toThrow("无法连接服务器");
});
it("快照通过接口获取，不依赖浏览器数据库", async () => {
  const workspace = createWorkspace();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        response([{ id: "snapshot", name: "旧简历", createdAt: "2026-11-05" }]),
      )
      .mockResolvedValueOnce(response({ workspace })),
  );
  expect(await listSnapshots()).toHaveLength(1);
  expect(await loadSnapshot("snapshot")).toEqual(workspace);
});
