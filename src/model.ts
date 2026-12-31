export type Status = "todo" | "working" | "ready";
export type SectionKind = "skills" | "projects" | "work" | "education";
export interface Bullet {
  id: string;
  text: string;
}
export interface Entry {
  id: string;
  title: string;
  subtitle: string;
  period: string;
  description: string;
  bullets: Bullet[];
}
export interface Section {
  id: string;
  kind: SectionKind;
  title: string;
  visible: boolean;
  entries: Entry[];
}
export interface Profile {
  name: string;
  role: string;
  location: string;
  phone: string;
  email: string;
  website: string;
  summary: string;
}
export interface RichNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichNode[];
}
export interface Note {
  status: Status;
  content: RichNode;
  updatedAt: string;
}
export interface DeletedItem {
  id: string;
  label: string;
  deletedAt: string;
  sectionId: string;
  entryId?: string;
  index: number;
  value: Entry | Bullet;
}
export interface Workspace {
  schemaVersion: 1;
  profile: Profile;
  sections: Section[];
  notes: Record<string, Note>;
  trash: DeletedItem[];
  example: boolean;
}
export interface Target {
  id: string;
  text: string;
  group: string;
  sectionId: string;
  project: boolean;
}
export const uid = () => crypto.randomUUID();
export const emptyDoc = (): RichNode => ({
  type: "doc",
  content: [{ type: "paragraph" }],
});
export const statusNames: Record<Status, string> = {
  todo: "未准备",
  working: "准备中",
  ready: "已就绪",
};

export function createWorkspace(example = true): Workspace {
  const bullet = (text: string): Bullet => ({ id: uid(), text });
  const entry = (
    title: string,
    subtitle = "",
    period = "",
    description = "",
    bullets: Bullet[] = [],
  ): Entry => ({ id: uid(), title, subtitle, period, description, bullets });
  return {
    schemaVersion: 1,
    example,
    profile: example
      ? {
          name: "示例候选人",
          role: "全栈开发",
          location: "",
          phone: "",
          email: "",
          website: "",
          summary:
            "虚构演示资料，仅用于体验编辑与面试准备。",
        }
      : {
          name: "",
          role: "",
          location: "",
          phone: "",
          email: "",
          website: "",
          summary: "",
        },
    sections: [
      {
        id: uid(),
        kind: "skills",
        title: "专业技能",
        visible: true,
        entries: [
          entry(
            "",
            "",
            "",
            "",
            example
              ? [
                  bullet(
                    "使用 TypeScript 编写表单。",
                  ),
                  bullet(
                    "使用 SQL 查询数据。",
                  ),
                  bullet(
                    "为业务逻辑编写单元测试。",
                  ),
                ]
              : [],
          ),
        ],
      },
      {
        id: uid(),
        kind: "projects",
        title: "项目经历",
        visible: true,
        entries: example
          ? [
              entry(
                "图书借阅演示",
                "课程练习",
                "示例周期",
                "模拟借书和归还流程。",
                [
                  bullet(
                    "设计借阅记录表。",
                  ),
                  bullet(
                    "实现书名搜索。",
                  ),
                  bullet(
                    "验证归还逻辑。",
                  ),
                ],
              ),
            ]
          : [],
      },
      {
        id: uid(),
        kind: "work",
        title: "工作经历",
        visible: true,
        entries: example
          ? [
              entry(
                "示例团队",
                "开发实习",
                "示例周期",
                "",
                [
                  bullet(
                    "编写测试用例。",
                  ),
                ],
              ),
            ]
          : [],
      },
      {
        id: uid(),
        kind: "education",
        title: "教育经历",
        visible: true,
        entries: example
          ? [entry("示例学校", "计算机课程", "示例周期")]
          : [],
      },
    ],
    notes: {},
    trash: [],
  };
}
export function targets(workspace: Workspace): Target[] {
  return workspace.sections
    .filter((s) => s.visible)
    .flatMap((section) =>
      section.entries.flatMap((entry) => [
        ...(section.kind === "projects"
          ? [
              {
                id: entry.id,
                text: entry.title || "未命名项目",
                group: section.title,
                sectionId: section.id,
                project: true,
              },
            ]
          : []),
        ...entry.bullets.map((b) => ({
          id: b.id,
          text: b.text || "未填写条目",
          group:
            section.kind === "skills"
              ? section.title
              : entry.title || section.title,
          sectionId: section.id,
          project: false,
        })),
      ]),
    );
}
export function move<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const next = index + direction;
  if (next < 0 || next >= list.length) return list;
  const result = [...list];
  [result[index], result[next]] = [result[next], result[index]];
  return result;
}
export function removeItem(
  w: Workspace,
  sectionId: string,
  entryId: string,
  bulletId?: string,
): Workspace {
  const next = structuredClone(w);
  const section = next.sections.find((s) => s.id === sectionId)!;
  const entryIndex = section.entries.findIndex((e) => e.id === entryId);
  const entry = section.entries[entryIndex];
  const index = bulletId
    ? entry.bullets.findIndex((b) => b.id === bulletId)
    : entryIndex;
  const value = bulletId
    ? entry.bullets.splice(index, 1)[0]
    : section.entries.splice(index, 1)[0];
  next.trash.unshift({
    id: uid(),
    label: "text" in value ? value.text : value.title,
    deletedAt: new Date().toISOString(),
    sectionId,
    entryId: bulletId ? entryId : undefined,
    index,
    value,
  });
  return next;
}
export function restoreItem(w: Workspace, trashId: string): Workspace {
  const next = structuredClone(w);
  const item = next.trash.find((t) => t.id === trashId)!;
  const section = next.sections.find((s) => s.id === item.sectionId)!;
  if (item.entryId) {
    const entry = section.entries.find((e) => e.id === item.entryId);
    if (!entry) throw new Error("请先恢复这条内容所属的项目或经历。");
    entry.bullets.splice(item.index, 0, item.value as Bullet);
  } else section.entries.splice(item.index, 0, item.value as Entry);
  next.trash = next.trash.filter((t) => t.id !== trashId);
  return next;
}
