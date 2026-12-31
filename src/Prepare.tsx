import { useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Code2,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListPlus,
  LockKeyhole,
  Quote,
  Redo2,
  Undo2,
  Unlink,
} from "lucide-react";
import {
  emptyDoc,
  statusNames,
  targets,
  type RichNode,
  type Status,
} from "./model";
import { StatusBadge } from "./components";
import { useWorkspace } from "./store";

const outline: RichNode[] = [
  "面试时怎么说",
  "可能被追问什么",
  "事实与依据",
  "还没弄清楚的地方",
].flatMap((text) => [
  { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] },
  { type: "paragraph" },
]);
function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("图片读取失败，请重新选择。"));
    reader.readAsDataURL(file);
  });
}
export function Prepare() {
  const { id } = useParams();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);
  const { workspace: w } = useWorkspace();
  const all = targets(w),
    target = all.find((t) => t.id === id);
  if (!target)
    return (
      <div className="empty-state">
        <h1>这条内容暂时不在简历中</h1>
        <p>它可能已被删除，或所属模块已隐藏。</p>
        <Link to="/">返回简历，检查模块或回收站 →</Link>
      </div>
    );
  return (
    <div className="prepare-page">
      <div className="prepare-top">
        <Link to="/" className="back-link">
          <ArrowLeft size={14} />
          返回简历
        </Link>
        <span className="prepare-context">{target.group}</span>
      </div>
      <div className="prepare-layout">
        <details className="note-directory">
          <summary>
            <List size={15} />
            准备目录
            <span>
              {all.findIndex((t) => t.id === id) + 1} / {all.length}
            </span>
          </summary>
          <div className="directory-popover">
            <div className="directory-heading">
              准备目录<span>{all.length} 项</span>
            </div>
            {w.sections
              .filter((s) => s.visible && all.some((t) => t.sectionId === s.id))
              .map((section) => (
                <div className="directory-group" key={section.id}>
                  <h3>{section.title}</h3>
                  {all
                    .filter((t) => t.sectionId === section.id)
                    .map((t) => (
                      <Link
                        key={t.id}
                        className={`directory-item ${id === t.id ? "active" : ""}`}
                        to={`/prepare/${t.id}`}
                        onClick={(event) =>
                          event.currentTarget
                            .closest("details")
                            ?.removeAttribute("open")
                        }
                      >
                        <StatusBadge
                          small
                          status={w.notes[t.id]?.status ?? "todo"}
                        />
                        <span>{t.project ? `${t.text} · 整体` : t.text}</span>
                      </Link>
                    ))}
                </div>
              ))}
          </div>
        </details>
        <NoteBody key={target.id} id={target.id} />
      </div>
    </div>
  );
}
function NoteBody({ id }: { id: string }) {
  const { workspace: w, update } = useWorkspace();
  const all = targets(w),
    index = all.findIndex((t) => t.id === id),
    target = all[index];
  const note = w.notes[id];
  const [error, setError] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const imageBusy = useRef(false);
  const upload = async (file: File) => {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) {
      setError("请选择 PNG、JPEG、GIF 或 WebP 图片。");
      return;
    }
    imageBusy.current = true;
    try {
      const src = await readImage(file);
      if (!editor.isDestroyed)
        editor.chain().focus().setImage({ src, alt: file.name }).run();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      imageBusy.current = false;
    }
  };
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          protocols: ["http", "https", "mailto"],
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      Image.configure({ allowBase64: true }),
    ],
    content: note?.content ?? emptyDoc(),
    editorProps: {
      attributes: {
        class: "note-editor",
        role: "textbox",
        "aria-label": "面试准备笔记",
        "data-placeholder": "从你最想讲清楚的地方开始写……",
      },
      transformPastedHTML: (html) => {
        const document = new DOMParser().parseFromString(html, "text/html");
        document.querySelectorAll("img").forEach((img) => {
          if (
            !/^data:image\/(png|jpeg|gif|webp);base64,/i.test(
              img.getAttribute("src") ?? "",
            )
          )
            img.remove();
        });
        return document.body.innerHTML;
      },
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) =>
          f.type.startsWith("image/"),
        );
        if (file) {
          event.preventDefault();
          void upload(file);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: current }) => {
      const content = current.getJSON() as RichNode;
      update((value) => ({
        ...value,
        notes: {
          ...value.notes,
          [id]: {
            status:
              value.notes[id]?.status === "ready"
                ? "ready"
                : current.isEmpty
                  ? "todo"
                  : "working",
            content,
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
  });
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      heading: current.isActive("heading"),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      code: current.isActive("codeBlock"),
      quote: current.isActive("blockquote"),
      link: current.isActive("link"),
      empty: current.isEmpty,
      undo: current.can().undo(),
      redo: current.can().redo(),
    }),
  });
  const changeStatus = (status: Status) =>
    update((value) => ({
      ...value,
      notes: {
        ...value.notes,
        [id]: {
          status,
          content: value.notes[id]?.content ?? emptyDoc(),
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  const addLink = () => {
    const link = url.trim();
    if (!/^(https?:\/\/|mailto:)/i.test(link)) {
      setError("链接需要以 https://、http:// 或 mailto: 开头。");
      return;
    }
    if (editor.state.selection.empty)
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: link,
          marks: [{ type: "link", attrs: { href: link } }],
        })
        .run();
    else
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: link })
        .run();
    setLinkOpen(false);
    setError("");
  };
  const tools = [
    {
      label: "二级标题",
      icon: Heading2,
      selected: active.heading,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "加粗",
      icon: Bold,
      selected: active.bold,
      action: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "斜体",
      icon: Italic,
      selected: active.italic,
      action: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "无序列表",
      icon: List,
      selected: active.bullet,
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "有序列表",
      icon: ListOrdered,
      selected: active.ordered,
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "引用",
      icon: Quote,
      selected: active.quote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "代码块",
      icon: Code2,
      selected: active.code,
      action: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      label: "插入链接",
      icon: Link2,
      selected: active.link,
      action: () => {
        setUrl(editor.getAttributes("link").href ?? "https://");
        setLinkOpen(!linkOpen);
      },
    },
    {
      label: "移除链接",
      icon: Unlink,
      disabled: !active.link,
      action: () => editor.chain().focus().unsetLink().run(),
    },
    {
      label: "插入图片",
      icon: ImagePlus,
      action: () => imageInput.current?.click(),
    },
    {
      label: "撤销",
      icon: Undo2,
      disabled: !active.undo,
      action: () => editor.chain().focus().undo().run(),
    },
    {
      label: "重做",
      icon: Redo2,
      disabled: !active.redo,
      action: () => editor.chain().focus().redo().run(),
    },
  ];
  return (
    <article className="note-paper">
      <div className="note-breadcrumb">
        {target.group}
        <span>/</span>
        {target.project ? "项目整体准备" : "条目准备"}
      </div>
      <div className="source-quote">
        <span>简历原文</span>
        <p>{target.text}</p>
      </div>
      <div className="note-title-row">
        <div>
          <h1>
            {target.project
              ? `${target.text} · 整体准备`
              : "这条内容，我会这样讲"}
          </h1>
          <p className="note-private">
            <LockKeyhole size={12} />
            仅自己可见
          </p>
        </div>
        <div className="note-meta">
          <label>
            准备状态
            <select
              aria-label="准备状态"
              value={note?.status ?? "todo"}
              onChange={(e) => changeStatus(e.target.value as Status)}
            >
              {Object.entries(statusNames).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="editor-toolbar" role="toolbar" aria-label="笔记格式">
        {tools.map((tool) => (
          <button
            key={tool.label}
            title={tool.label}
            aria-label={tool.label}
            aria-pressed={tool.selected ?? false}
            disabled={tool.disabled}
            onClick={tool.action}
            className={tool.selected ? "active" : ""}
          >
            <tool.icon size={16} />
          </button>
        ))}
      </div>
      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        aria-label="选择笔记图片"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && !imageBusy.current) void upload(file);
          e.target.value = "";
        }}
      />
      {linkOpen && (
        <form
          className="link-form"
          onSubmit={(e) => {
            e.preventDefault();
            addLink();
          }}
        >
          <input
            autoFocus
            aria-label="链接地址"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://"
          />
          <button className="button primary" type="submit">
            插入
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => setLinkOpen(false)}
          >
            取消
          </button>
        </form>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="editor-container">
        <EditorContent editor={editor} />
        {active.empty && (
          <div className="editor-empty-hint">
            <p>不必一开始就写出标准答案。先记下你的真实做法、疑问和理解。</p>
            <button
              className="button secondary"
              onClick={() =>
                editor.chain().focus().insertContent(outline).run()
              }
            >
              <ListPlus size={15} />
              插入参考提纲
            </button>
          </div>
        )}
      </div>
      <div className="note-footer">
        <span>支持粘贴图片 · 选中文字可添加链接</span>
        {active.link && (
          <a
            className="text-button"
            href={editor.getAttributes("link").href}
            target="_blank"
            rel="noopener noreferrer"
          >
            打开链接 ↗
          </a>
        )}
        {!active.empty && (
          <button
            className="text-button"
            onClick={() =>
              editor.chain().focus("end").insertContent(outline).run()
            }
          >
            <ListPlus size={13} />
            追加参考提纲
          </button>
        )}
      </div>
      <div className="note-pagination">
        {index > 0 ? (
          <Link to={`/prepare/${all[index - 1].id}`}>
            <ArrowLeft size={14} />
            上一条
          </Link>
        ) : (
          <span />
        )}
        <span>
          {index + 1} / {all.length}
        </span>
        {index < all.length - 1 ? (
          <Link to={`/prepare/${all[index + 1].id}`}>
            下一条
            <ArrowRight size={14} />
          </Link>
        ) : (
          <Link to="/">
            回到简历
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </article>
  );
}
