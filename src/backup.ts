import { type Workspace, type RichNode } from "./model";

export interface Backup {
  format: "jobstudy-backup";
  version: 1;
  exportedAt: string;
  workspace: Workspace;
}
export const makeBackup = (workspace: Workspace): Backup => ({
  format: "jobstudy-backup",
  version: 1,
  exportedAt: new Date().toISOString(),
  workspace,
});
export function downloadBackup(workspace: Workspace, prefix = "简历研习室") {
  const blob = new Blob([JSON.stringify(makeBackup(workspace), null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = `${prefix}_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const object = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
function check(
  condition: unknown,
  message = "备份内容不完整或格式有误。",
): asserts condition {
  if (!condition) throw new Error(message);
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeLink = (value: unknown) =>
  typeof value === "string" && /^(https?:\/\/|mailto:)/i.test(value);
const safeImage = (value: unknown) =>
  typeof value === "string" &&
  /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(value);
const nodeTypes = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "codeBlock",
  "hardBreak",
  "horizontalRule",
  "image",
]);
const markTypes = new Set([
  "bold",
  "italic",
  "strike",
  "code",
  "link",
  "underline",
]);
function rich(node: unknown): asserts node is RichNode {
  check(
    object(node) && typeof node.type === "string" && nodeTypes.has(node.type),
    "笔记包含不支持的内容格式。",
  );
  if (node.type === "text")
    check(typeof node.text === "string" && node.text.length > 0);
  if (node.attrs !== undefined) check(object(node.attrs));
  const attrs = (node.attrs ?? {}) as Record<string, unknown>;
  if (node.type === "heading") check(attrs.level === 2 || attrs.level === 3);
  if (node.type === "image")
    check(
      safeImage(attrs.src),
      "备份图片必须是内嵌的 PNG、JPEG、GIF 或 WebP。",
    );
  if (node.type === "orderedList")
    check(attrs.start === undefined || Number.isInteger(attrs.start));
  if (node.marks !== undefined) {
    check(Array.isArray(node.marks));
    node.marks.forEach((mark) => {
      check(
        object(mark) &&
          typeof mark.type === "string" &&
          markTypes.has(mark.type),
      );
      if (mark.type === "link")
        check(
          object(mark.attrs) && safeLink(mark.attrs.href),
          "笔记链接格式不安全。",
        );
    });
  }
  if (node.content !== undefined) {
    check(Array.isArray(node.content));
    node.content.forEach(rich);
  }
  // Enforce the editor's document hierarchy at the untrusted import boundary.
  const content = (node.content ?? []) as RichNode[];
  const blocks = new Set([
    "paragraph",
    "heading",
    "bulletList",
    "orderedList",
    "blockquote",
    "codeBlock",
    "horizontalRule",
    "image",
  ]);
  if (node.type === "doc" || node.type === "blockquote")
    check(content.every((n) => blocks.has(n.type)));
  if (node.type === "paragraph" || node.type === "heading")
    check(content.every((n) => n.type === "text" || n.type === "hardBreak"));
  if (node.type === "codeBlock")
    check(content.every((n) => n.type === "text" && !n.marks?.length));
  if (node.type === "bulletList" || node.type === "orderedList")
    check(content.length > 0 && content.every((n) => n.type === "listItem"));
  if (node.type === "listItem")
    check(
      content[0]?.type === "paragraph" &&
        content.every((n) => blocks.has(n.type)),
    );
  if (["text", "image", "hardBreak", "horizontalRule"].includes(node.type))
    check(content.length === 0);
}
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("无法读取文件，请选择研习室导出的 JSON 备份。");
  }
  check(
    object(data) && data.format === "jobstudy-backup" && data.version === 1,
    "不是有效的研习室 v1 备份。",
  );
  check(
    typeof data.exportedAt === "string" &&
      !Number.isNaN(Date.parse(data.exportedAt)),
  );
  validateWorkspace(data.workspace);
  return data as unknown as Backup;
}
export function validateWorkspace(w: unknown): asserts w is Workspace {
  check(object(w) && w.schemaVersion === 1 && typeof w.example === "boolean");
  check(object(w.profile));
  for (const key of [
    "name",
    "role",
    "location",
    "phone",
    "email",
    "website",
    "summary",
  ])
    check(typeof w.profile[key] === "string");
  check(
    Array.isArray(w.sections) &&
      w.sections.length === 4 &&
      Array.isArray(w.trash) &&
      object(w.notes),
  );
  const ids = new Set<string>(),
    targetIds = new Set<string>(),
    sectionIds = new Set<string>(),
    entryIds = new Map<string, string>();
  const addId = (value: unknown) => {
    check(
      typeof value === "string" && uuid.test(value) && !ids.has(value),
      "备份中存在无效或重复标识。",
    );
    ids.add(value);
    return value;
  };
  const bullet = (value: unknown) => {
    check(object(value) && typeof value.text === "string");
    targetIds.add(addId(value.id));
  };
  const entry = (value: unknown, sectionId: string, project: boolean) => {
    check(
      object(value) &&
        ["title", "subtitle", "period", "description"].every(
          (key) => typeof value[key] === "string",
        ) &&
        Array.isArray(value.bullets),
    );
    const id = addId(value.id);
    entryIds.set(id, sectionId);
    if (project) targetIds.add(id);
    value.bullets.forEach(bullet);
  };
  const kinds = new Set<string>();
  for (const section of w.sections) {
    check(
      object(section) &&
        typeof section.kind === "string" &&
        ["skills", "projects", "work", "education"].includes(section.kind) &&
        !kinds.has(section.kind),
    );
    kinds.add(section.kind);
    check(
      typeof section.title === "string" &&
        typeof section.visible === "boolean" &&
        Array.isArray(section.entries),
    );
    const id = addId(section.id);
    sectionIds.add(id);
    if (section.kind === "skills") check(section.entries.length === 1);
    section.entries.forEach((e) => entry(e, id, section.kind === "projects"));
  }
  // Collect deleted entries first so a separately deleted child can refer to its deleted parent.
  for (const item of w.trash) {
    check(
      object(item) &&
        typeof item.label === "string" &&
        typeof item.deletedAt === "string" &&
        !Number.isNaN(Date.parse(item.deletedAt)) &&
        typeof item.sectionId === "string" &&
        sectionIds.has(item.sectionId) &&
        Number.isInteger(item.index) &&
        (item.index as number) >= 0,
    );
    addId(item.id);
    if (item.entryId === undefined) {
      const section = w.sections.find(
        (s) => (s as Record<string, unknown>).id === item.sectionId,
      ) as Record<string, unknown>;
      check(section.kind !== "skills");
      entry(item.value, item.sectionId, section.kind === "projects");
    }
  }
  for (const item of w.trash as Record<string, unknown>[]) {
    if (item.entryId !== undefined) {
      check(
        typeof item.entryId === "string" &&
          entryIds.get(item.entryId) === item.sectionId,
        "回收站条目缺少对应的项目或经历。",
      );
      bullet(item.value);
    }
  }
  for (const [id, note] of Object.entries(w.notes)) {
    check(targetIds.has(id), "笔记缺少对应的简历条目。");
    check(
      object(note) &&
        ["todo", "working", "ready"].includes(note.status as string) &&
        typeof note.updatedAt === "string" &&
        !Number.isNaN(Date.parse(note.updatedAt)),
    );
    rich(note.content);
    check(note.content.type === "doc");
  }
}
