import { useLayoutEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Plus,
  Trash2,
} from "lucide-react";
import { Field, Reorder, StatusBadge } from "./components";
import { useWorkspace } from "./store";
import {
  move,
  removeItem,
  targets,
  uid,
  type Entry,
  type RichNode,
  type Section,
  type Workspace,
} from "./model";

let resumeScroll = 0;
function noteText(node: RichNode): string {
  return (
    node.text ??
    node.content?.map(noteText).join(node.type === "doc" ? "\n" : "") ??
    ""
  );
}
export function Resume({ preview = false }: { preview?: boolean }) {
  const { workspace: w, update } = useWorkspace();
  const [mode, setMode] = useState<"edit" | "prepare">("prepare");
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [activeSection, setActiveSection] = useState(w.sections[0].id);
  const editing = !preview && mode === "edit";
  const allTargets = targets(w);
  const indexSections = w.sections.filter(
    (section) => editing || section.visible,
  );
  const activeIndex =
    indexSections.find((section) => section.id === activeSection)?.id ??
    indexSections[0]?.id;
  const done = allTargets.filter(
    (t) => w.notes[t.id]?.status === "ready",
  ).length;
  useLayoutEffect(() => {
    if (preview) {
      window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, resumeScroll);
    const remember = () => {
      resumeScroll = window.scrollY;
    };
    window.addEventListener("scroll", remember);
    return () => window.removeEventListener("scroll", remember);
  }, [preview]);
  const edit = (fn: (draft: Workspace) => void) =>
    update((value) => {
      const next = structuredClone(value);
      next.example = false;
      fn(next);
      return next;
    });
  const patchSection = (id: string, fn: (section: Section) => void) =>
    edit((draft) => fn(draft.sections.find((s) => s.id === id)!));
  const patchEntry = (
    sectionId: string,
    entryId: string,
    fn: (entry: Entry) => void,
  ) =>
    patchSection(sectionId, (section) =>
      fn(section.entries.find((e) => e.id === entryId)!),
    );
  const isTodo = (id: string) => !w.notes[id] || w.notes[id].status === "todo";
  const candidates =
    onlyTodo && !editing ? allTargets.filter((t) => isTodo(t.id)) : allTargets;
  const selected =
    candidates.find((t) => t.id === selectedId) ??
    candidates.find((t) => w.notes[t.id]?.status === "working") ??
    candidates.find((t) => !t.project && t.group !== "专业技能") ??
    candidates[0];
  const selectedNote = selected ? w.notes[selected.id] : undefined;
  const noteLink = (id: string, label = "准备话术") => (
    <Link
      className="note-link"
      to={`/prepare/${id}`}
      aria-label={`${label}：${allTargets.find((t) => t.id === id)?.text}`}
    >
      <StatusBadge status={w.notes[id]?.status ?? "todo"} />
      <span className="note-link-label">准备话术</span>
      <ArrowRight size={14} />
    </Link>
  );

  return (
    <div className={`resume-page ${preview ? "preview-page" : ""}`}>
      {!preview && (
        <>
          <div className="resume-toolbar">
            <div className="resume-title-group">
              <h1>我的简历</h1>
              <div className="segmented">
                <button
                  className={mode === "edit" ? "active" : ""}
                  onClick={() => setMode("edit")}
                >
                  编辑简历
                </button>
                <button
                  className={mode === "prepare" ? "active" : ""}
                  onClick={() => setMode("prepare")}
                >
                  准备面试
                </button>
              </div>
            </div>
            <div className="toolbar-right">
              <span className="compact-progress">
                <strong>{done}</strong> / {allTargets.length} 项已就绪
              </span>
              {!editing && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={onlyTodo}
                    onChange={(e) => setOnlyTodo(e.target.checked)}
                  />
                  只看未准备
                </label>
              )}
              <Link className="button secondary" to="/preview">
                <Eye size={15} />
                简历预览
              </Link>
            </div>
          </div>
          <nav className="section-index" aria-label="简历模块索引">
            {indexSections.map((section) => (
              <button
                key={section.id}
                className={`${activeIndex === section.id ? "active" : ""} ${!section.visible ? "index-hidden" : ""}`}
                aria-current={
                  activeIndex === section.id ? "location" : undefined
                }
                onClick={() => {
                  setActiveSection(section.id);
                  document
                    .getElementById(`section-${section.id}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {section.title}
                {!section.visible && <span>已隐藏</span>}
              </button>
            ))}
          </nav>
          <div className="paper-caption">
            <span>
              <FileText size={13} />
              {w.profile.name ? `${w.profile.name}的简历` : "我的简历"}
              {w.example && (
                <span className="example-tag">示例内容 · 可直接修改</span>
              )}
            </span>
            <span>
              {editing
                ? "点击文字编辑 · 内容自动保存"
                : "点击任意条目，展开你的面试准备"}
            </span>
          </div>
        </>
      )}
      {preview && (
        <div className="preview-toolbar">
          <Link className="button secondary" to="/">
            ← 返回研习室
          </Link>
          <span>简历预览 · 仅展示对外内容</span>
        </div>
      )}
      <div className={`resume-layout ${editing ? "editing-layout" : ""}`}>
        <article
          className={`resume-paper ${editing ? "is-editing" : ""}`}
          aria-label="简历正文"
        >
          <header className="profile-header">
            <div className="profile-top">
              <div>
                {editing ? (
                  <>
                    <Field
                      className="profile-name"
                      label="姓名"
                      value={w.profile.name}
                      onChange={(v) =>
                        edit((d) => {
                          d.profile.name = v;
                        })
                      }
                    />
                    <Field
                      className="profile-role"
                      label="求职方向"
                      value={w.profile.role}
                      onChange={(v) =>
                        edit((d) => {
                          d.profile.role = v;
                        })
                      }
                    />
                  </>
                ) : (
                  <>
                    <h2 className="profile-name">
                      {w.profile.name || (!preview ? "你的姓名" : "")}
                    </h2>
                    <p className="profile-role">
                      {w.profile.role || (!preview ? "你的求职方向" : "")}
                    </p>
                  </>
                )}
              </div>
            </div>
            {editing ? (
              <div className="contact-edit">
                {(["location", "phone", "email", "website"] as const).map(
                  (key, i) => (
                    <Field
                      key={key}
                      value={w.profile[key]}
                      label={["所在地", "联系电话", "电子邮箱", "个人网站"][i]}
                      onChange={(v) =>
                        edit((d) => {
                          d.profile[key] = v;
                        })
                      }
                    />
                  ),
                )}
              </div>
            ) : (
              <div className="profile-contact">
                {[
                  w.profile.location,
                  w.profile.phone,
                  w.profile.email,
                  w.profile.website,
                ]
                  .filter(Boolean)
                  .map((text, i) => (
                    <span key={i}>{text}</span>
                  ))}
              </div>
            )}
            {editing ? (
              <Field
                multiline
                label="个人简介（选填）"
                value={w.profile.summary}
                onChange={(v) =>
                  edit((d) => {
                    d.profile.summary = v;
                  })
                }
              />
            ) : (
              w.profile.summary && (
                <p className="profile-summary">{w.profile.summary}</p>
              )
            )}
          </header>
          {w.sections.map((section, sectionIndex) => {
            if (!section.visible && !editing) return null;
            if (
              !editing &&
              !preview &&
              onlyTodo &&
              !allTargets.some(
                (t) => t.sectionId === section.id && isTodo(t.id),
              )
            )
              return null;
            return (
              <section
                key={section.id}
                id={`section-${section.id}`}
                className={`resume-section ${!section.visible ? "section-hidden" : ""}`}
              >
                <div className="section-heading">
                  <h3>{section.title}</h3>
                  <span className="section-line" />
                  {editing ? (
                    <div className="section-controls">
                      <Reorder
                        index={sectionIndex}
                        length={w.sections.length}
                        label={section.title}
                        onMove={(dir) =>
                          edit((d) => {
                            d.sections = move(d.sections, sectionIndex, dir);
                          })
                        }
                      />
                      <button
                        className="icon-button"
                        aria-label={`${section.visible ? "隐藏" : "显示"}${section.title}`}
                        title={
                          section.visible ? "隐藏模块（保留内容）" : "显示模块"
                        }
                        onClick={() =>
                          patchSection(section.id, (s) => {
                            s.visible = !s.visible;
                          })
                        }
                      >
                        {section.visible ? (
                          <Eye size={15} />
                        ) : (
                          <EyeOff size={15} />
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="section-number">0{sectionIndex + 1}</span>
                  )}
                </div>
                {section.entries.map((entry, entryIndex) => {
                  const bullets =
                    !editing && !preview && onlyTodo
                      ? entry.bullets.filter((b) => isTodo(b.id))
                      : entry.bullets;
                  if (
                    !editing &&
                    !preview &&
                    onlyTodo &&
                    !bullets.length &&
                    (section.kind !== "projects" || !isTodo(entry.id)) &&
                    section.kind !== "education"
                  )
                    return null;
                  return (
                    <div className="resume-entry" key={entry.id}>
                      {section.kind !== "skills" && (
                        <>
                          <div className="entry-top">
                            {editing ? (
                              <Field
                                className="entry-title"
                                label={`${section.title}名称`}
                                value={entry.title}
                                onChange={(v) =>
                                  patchEntry(section.id, entry.id, (e) => {
                                    e.title = v;
                                  })
                                }
                              />
                            ) : (
                              <h4>{entry.title}</h4>
                            )}
                            {editing ? (
                              <Field
                                className="entry-period"
                                label="起止时间"
                                value={entry.period}
                                onChange={(v) =>
                                  patchEntry(section.id, entry.id, (e) => {
                                    e.period = v;
                                  })
                                }
                              />
                            ) : (
                              <span className="entry-period">
                                {entry.period}
                              </span>
                            )}
                          </div>
                          {editing ? (
                            <Field
                              className="entry-subtitle"
                              label={
                                section.kind === "education"
                                  ? "专业、学历"
                                  : "角色、职位或技术栈"
                              }
                              value={entry.subtitle}
                              onChange={(v) =>
                                patchEntry(section.id, entry.id, (e) => {
                                  e.subtitle = v;
                                })
                              }
                            />
                          ) : (
                            entry.subtitle && (
                              <p className="entry-subtitle">{entry.subtitle}</p>
                            )
                          )}
                          {editing ? (
                            <Field
                              multiline
                              label="概述（选填）"
                              value={entry.description}
                              onChange={(v) =>
                                patchEntry(section.id, entry.id, (e) => {
                                  e.description = v;
                                })
                              }
                            />
                          ) : (
                            entry.description && (
                              <p className="entry-description">
                                {entry.description}
                              </p>
                            )
                          )}
                          {!preview &&
                            section.kind === "projects" &&
                            (editing || !onlyTodo || isTodo(entry.id)) && (
                              <Link
                                className="project-note"
                                to={`/prepare/${entry.id}`}
                                onMouseEnter={() => setSelectedId(entry.id)}
                                onFocus={() => setSelectedId(entry.id)}
                              >
                                <StatusBadge
                                  status={w.notes[entry.id]?.status ?? "todo"}
                                  small
                                />
                                项目整体准备
                                <ArrowRight size={12} />
                              </Link>
                            )}
                          {editing && (
                            <div className="entry-actions">
                              <Reorder
                                index={entryIndex}
                                length={section.entries.length}
                                label="经历"
                                onMove={(dir) =>
                                  patchSection(section.id, (s) => {
                                    s.entries = move(
                                      s.entries,
                                      entryIndex,
                                      dir,
                                    );
                                  })
                                }
                              />
                              <button
                                className="text-button danger"
                                onClick={() =>
                                  update((value) =>
                                    removeItem(value, section.id, entry.id),
                                  )
                                }
                              >
                                <Trash2 size={12} />
                                删除
                                {section.kind === "projects" ? "项目" : "经历"}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                      <ul className="bullet-list">
                        {bullets.map((bullet) => {
                          const bulletIndex = entry.bullets.findIndex(
                            (b) => b.id === bullet.id,
                          );
                          return (
                            <li
                              className={`resume-bullet ${!preview && !editing && selected?.id === bullet.id ? "selected-bullet" : ""}`}
                              key={bullet.id}
                              onMouseEnter={() => {
                                if (!editing && !preview)
                                  setSelectedId(bullet.id);
                              }}
                              onFocus={() => {
                                if (!editing && !preview)
                                  setSelectedId(bullet.id);
                              }}
                            >
                              <span className="bullet-dot">•</span>
                              {editing ? (
                                <>
                                  <Field
                                    multiline
                                    label="条目内容"
                                    value={bullet.text}
                                    onChange={(v) =>
                                      patchEntry(section.id, entry.id, (e) => {
                                        e.bullets.find(
                                          (b) => b.id === bullet.id,
                                        )!.text = v;
                                      })
                                    }
                                  />
                                  <div className="bullet-actions">
                                    <Reorder
                                      index={bulletIndex}
                                      length={entry.bullets.length}
                                      label="条目"
                                      onMove={(dir) =>
                                        patchEntry(
                                          section.id,
                                          entry.id,
                                          (e) => {
                                            e.bullets = move(
                                              e.bullets,
                                              bulletIndex,
                                              dir,
                                            );
                                          },
                                        )
                                      }
                                    />
                                    <button
                                      className="icon-button danger"
                                      aria-label="删除条目"
                                      title="删除条目"
                                      onClick={() =>
                                        update((value) =>
                                          removeItem(
                                            value,
                                            section.id,
                                            entry.id,
                                            bullet.id,
                                          ),
                                        )
                                      }
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </>
                              ) : preview ? (
                                <span>{bullet.text}</span>
                              ) : (
                                <>
                                  <Link
                                    className="bullet-text"
                                    to={`/prepare/${bullet.id}`}
                                  >
                                    <span className="bullet-copy">
                                      {bullet.text || "未填写条目"}
                                    </span>
                                  </Link>
                                  {noteLink(bullet.id)}
                                </>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      {editing && section.kind !== "education" && (
                        <button
                          className="add-button"
                          onClick={() =>
                            patchEntry(section.id, entry.id, (e) => {
                              e.bullets.push({ id: uid(), text: "" });
                            })
                          }
                        >
                          <Plus size={13} />
                          添加
                          {section.kind === "skills" ? "技能" : "职责或成果"}
                        </button>
                      )}
                    </div>
                  );
                })}
                {editing && section.kind !== "skills" && (
                  <button
                    className="add-button add-entry"
                    onClick={() =>
                      patchSection(section.id, (s) => {
                        s.entries.push({
                          id: uid(),
                          title: "",
                          subtitle: "",
                          period: "",
                          description: "",
                          bullets: [],
                        });
                      })
                    }
                  >
                    <Plus size={14} />
                    添加
                    {section.kind === "projects"
                      ? "项目"
                      : section.kind === "work"
                        ? "工作经历"
                        : "教育经历"}
                  </button>
                )}
                {!editing && !preview && section.entries.length === 0 && (
                  <p className="section-empty">
                    还没有内容，切换到「编辑简历」开始填写。
                  </p>
                )}
              </section>
            );
          })}
          {!editing &&
            !preview &&
            onlyTodo &&
            !allTargets.some((t) => isTodo(t.id)) && (
              <p className="section-empty">
                所有可见条目都已开始准备。取消筛选可查看全部内容。
              </p>
            )}
          <footer className="paper-footer">
            <span>
              {preview ? w.profile.name : "写下经历，也留下你的理解。"}
            </span>
            <span>{preview ? "简历" : "个人简历"}</span>
          </footer>
        </article>
        {!preview && !editing && selected && (
          <aside className="margin-note" aria-label="条目准备摘要">
            <h2>这一条，准备到哪里了？</h2>
            <p className="margin-source">{selected.text}</p>
            <span className="margin-flag">
              <Flag size={12} />
              {selectedNote?.status === "ready"
                ? "已就绪"
                : selectedNote?.status === "working"
                  ? "继续梳理"
                  : "待准备"}
            </span>
            <p className="margin-excerpt">
              {selectedNote
                ? noteText(selectedNote.content).trim() ||
                  "还没有写下准备内容，先记录你的做法与理解。"
                : "还没有准备笔记。可以先记下实际做法，再整理可能被追问的问题。"}
            </p>
            <Link className="continue-note" to={`/prepare/${selected.id}`}>
              {selectedNote ? "继续准备" : "开始准备"}
              <ArrowRight size={15} />
            </Link>
            <p className="margin-help">
              移到简历的某一条，查看对应准备。点击条目，进入完整笔记。
            </p>
          </aside>
        )}
      </div>
      {!preview && (
        <div className="below-paper">
          <span>黄色标记当前关注的条目</span>
          <span>
            {done} / {allTargets.length} 个准备项已就绪
          </span>
        </div>
      )}
    </div>
  );
}
