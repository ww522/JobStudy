import { describe, expect, it } from "vitest";
import {
  createWorkspace,
  emptyDoc,
  move,
  removeItem,
  restoreItem,
  targets,
} from "./model";

describe("简历与准备关系", () => {
  it("修改措辞、排序后准备 ID 仍稳定，隐藏模块只影响可见目录", () => {
    const w = createWorkspace();
    const skill = w.sections[0].entries[0].bullets[0];
    w.notes[skill.id] = {
      status: "ready",
      content: emptyDoc(),
      updatedAt: new Date().toISOString(),
    };
    skill.text = "修改后的技能";
    w.sections[0].entries[0].bullets = move(
      w.sections[0].entries[0].bullets,
      0,
      1,
    );
    expect(targets(w).find((t) => t.id === skill.id)?.text).toBe(
      "修改后的技能",
    );
    expect(w.notes[skill.id].status).toBe("ready");
    w.sections[0].visible = false;
    expect(targets(w).some((t) => t.id === skill.id)).toBe(false);
    expect(w.notes[skill.id].status).toBe("ready");
  });
  it("项目级联删除恢复保留全部笔记，子条目需先恢复所属项目", () => {
    const w = createWorkspace();
    const project = w.sections[1].entries[0];
    const child = project.bullets[0];
    w.notes[child.id] = {
      status: "working",
      content: emptyDoc(),
      updatedAt: new Date().toISOString(),
    };
    const deletedChild = removeItem(w, w.sections[1].id, project.id, child.id);
    const deletedProject = removeItem(
      deletedChild,
      w.sections[1].id,
      project.id,
    );
    expect(targets(deletedProject).some((t) => t.id === project.id)).toBe(
      false,
    );
    expect(() => restoreItem(deletedProject, deletedChild.trash[0].id)).toThrow(
      "请先恢复",
    );
    const restoredProject = restoreItem(
      deletedProject,
      deletedProject.trash[0].id,
    );
    const restored = restoreItem(restoredProject, deletedChild.trash[0].id);
    expect(targets(restored).some((t) => t.id === child.id)).toBe(true);
    expect(restored.notes[child.id].status).toBe("working");
    expect(restored.trash).toHaveLength(0);
  });
});
