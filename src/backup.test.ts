import { describe, expect, it } from "vitest";
import { makeBackup, parseBackup } from "./backup";
import { createWorkspace, emptyDoc, removeItem } from "./model";

describe("完整备份导入边界", () => {
  it("包含隐藏模块、回收站、图片与笔记的备份往返无损", () => {
    const w = createWorkspace();
    const entry = w.sections[1].entries[0];
    w.sections[0].visible = false;
    w.notes[entry.bullets[0].id] = {
      status: "ready",
      updatedAt: new Date().toISOString(),
      content: {
        type: "doc",
        content: [
          { type: "image", attrs: { src: "data:image/png;base64,aGVsbG8=" } },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "参考",
                marks: [
                  { type: "link", attrs: { href: "https://example.com" } },
                ],
              },
            ],
          },
        ],
      },
    };
    const childRemoved = removeItem(
      w,
      w.sections[1].id,
      entry.id,
      entry.bullets[0].id,
    );
    const removed = removeItem(childRemoved, w.sections[1].id, entry.id);
    expect(parseBackup(JSON.stringify(makeBackup(removed))).workspace).toEqual(
      removed,
    );
  });
  it("拒绝重复 ID、孤立笔记、损坏结构和未知版本", () => {
    const w = createWorkspace();
    w.sections[0].entries[0].bullets[1].id =
      w.sections[0].entries[0].bullets[0].id;
    expect(() => parseBackup(JSON.stringify(makeBackup(w)))).toThrow(
      "重复标识",
    );
    const invalid = createWorkspace();
    invalid.notes[crypto.randomUUID()] = {
      status: "ready",
      content: emptyDoc(),
      updatedAt: new Date().toISOString(),
    };
    expect(() => parseBackup(JSON.stringify(makeBackup(invalid)))).toThrow(
      "缺少对应",
    );
    expect(() => parseBackup("{bad")).toThrow("无法读取");
    expect(() =>
      parseBackup(
        JSON.stringify({ ...makeBackup(createWorkspace()), version: 2 }),
      ),
    ).toThrow("v1");
    expect(() =>
      parseBackup(
        JSON.stringify({ ...makeBackup(createWorkspace()), workspace: {} }),
      ),
    ).toThrow("格式");
  });
  it("拒绝危险链接、外部图片和无效富文本层级", () => {
    const w = createWorkspace();
    const id = w.sections[0].entries[0].bullets[0].id;
    w.notes[id] = {
      status: "working",
      updatedAt: new Date().toISOString(),
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "危险链接",
                marks: [
                  { type: "link", attrs: { href: "javascript:alert(1)" } },
                ],
              },
            ],
          },
        ],
      },
    };
    expect(() => parseBackup(JSON.stringify(makeBackup(w)))).toThrow("不安全");
    w.notes[id].content = {
      type: "doc",
      content: [{ type: "image", attrs: { src: "https://example.com/x.png" } }],
    };
    expect(() => parseBackup(JSON.stringify(makeBackup(w)))).toThrow("内嵌");
    w.notes[id].content = {
      type: "doc",
      content: [{ type: "text", text: "不属于顶层的文本" }],
    };
    expect(() => parseBackup(JSON.stringify(makeBackup(w)))).toThrow("格式");
  });
});
