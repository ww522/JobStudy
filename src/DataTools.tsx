import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArchiveRestore,
  Download,
  FolderClock,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createWorkspace, restoreItem, targets, type Workspace } from "./model";
import { listSnapshots, loadSnapshot } from "./storage";
import type { SnapshotSummary } from "./contracts";
import { downloadBackup, parseBackup, type Backup } from "./backup";
import { useWorkspace } from "./store";

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-header">
        <div>
          <div className="eyebrow">我的服务器资料</div>
          <h2 id="modal-title">{title}</h2>
        </div>
        <button className="icon-button" aria-label="关闭弹窗" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function DataTools() {
  const { workspace: w, update, saveState, replace } = useWorkspace();
  const [panel, setPanel] = useState<"backup" | "trash" | null>(null);
  const [pending, setPending] = useState<Backup>();
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const close = () => {
    if (!busy) {
      setPanel(null);
      setPending(undefined);
      setClearConfirm(false);
      setMessage("");
    }
  };
  const refreshSnapshots = async () => setSnapshots(await listSnapshots());
  const open = async (value: "backup" | "trash") => {
    setMessage("");
    setPanel(value);
    if (value === "backup") {
      try {
        await refreshSnapshots();
      } catch {
        setMessage("无法读取恢复快照，请稍后重试。");
      }
    }
  };
  const apply = async (next: Workspace, success: string) => {
    setBusy(true);
    setMessage("");
    try {
      await replace(next);
      setPending(undefined);
      setClearConfirm(false);
      await refreshSnapshots();
      setMessage(success);
    } catch {
      setMessage(
        "未能确认替换结果，请查看保存提示，并重新读取服务器数据确认。当前页面内容可先导出备份。",
      );
    } finally {
      setBusy(false);
    }
  };
  const exportCurrent = async () => {
    setBusy(true);
    try {
      downloadBackup(w);
      setMessage(
        saveState === "saved"
          ? "完整备份已生成，请保管好下载的 JSON 文件。"
          : "已导出当前页面内容，包含尚未保存到服务器的编辑。请妥善保管。",
      );
    } catch {
      setMessage("备份文件生成失败，请重试。");
    } finally {
      setBusy(false);
    }
  };
  const loadFile = async (selected: File) => {
    setBusy(true);
    setPending(undefined);
    setMessage("");
    try {
      setPending(parseBackup(await selected.text()));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="data-tools">
        <button
          className="topbar-tool"
          aria-label="回收站"
          onClick={() => void open("trash")}
        >
          <Trash2 size={14} />
          <span>回收站</span>
          {w.trash.length > 0 && <i>{w.trash.length}</i>}
        </button>
        <button className="topbar-tool" onClick={() => void open("backup")}>
          <ArchiveRestore size={15} />
          <span>备份与恢复</span>
        </button>
      </div>
      {panel && (
        <Modal
          title={panel === "trash" ? "回收站" : "备份与恢复"}
          onClose={close}
        >
          {panel === "trash" ? (
            <>
              <p className="modal-intro">
                删除的条目与经历保存在这里，对应准备笔记也会保留。
              </p>
              {w.trash.length === 0 ? (
                <div className="trash-empty">
                  <FolderClock size={35} />
                  <h3>回收站是空的</h3>
                  <p>认真积累的内容，我们会替你留好恢复入口。</p>
                </div>
              ) : (
                <div className="trash-list">
                  {w.trash.map((item) => (
                    <div key={item.id} className="trash-row">
                      <div>
                        <strong>{item.label || "未命名内容"}</strong>
                        <small>
                          {item.entryId ? "条目" : "项目 / 经历"} ·{" "}
                          {new Date(item.deletedAt).toLocaleString("zh-CN")}
                        </small>
                      </div>
                      <button
                        className="button secondary"
                        onClick={() => {
                          try {
                            update((value) => restoreItem(value, item.id));
                            setMessage("已恢复，原有笔记关联保持不变。");
                          } catch (e) {
                            setMessage((e as Error).message);
                          }
                        }}
                      >
                        <RotateCcw size={13} />
                        恢复
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="modal-intro">
                内容保存在服务器。完整备份包含当前简历、私人笔记、图片和回收站，可下载到自己的电脑保存。
              </p>
              <div className="backup-actions">
                <button
                  className="backup-action"
                  disabled={busy}
                  onClick={() => void exportCurrent()}
                >
                  <Download size={22} />
                  <strong>导出完整备份</strong>
                  <span>将全部内容保存为 JSON 文件</span>
                </button>
                <button
                  className="backup-action"
                  disabled={busy}
                  onClick={() => file.current?.click()}
                >
                  <Upload size={22} />
                  <strong>从备份恢复</strong>
                  <span>选择此前导出的 JSON 文件</span>
                </button>
              </div>
              <input
                ref={file}
                hidden
                type="file"
                accept=".json,application/json"
                aria-label="选择备份文件"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) void loadFile(selected);
                  e.target.value = "";
                }}
              />
              {pending && (
                <div className="restore-confirm">
                  <h3>确认恢复这份备份？</h3>
                  <p>
                    {pending.workspace.profile.name || "未命名简历"} ·{" "}
                    {targets(pending.workspace).length} 个准备项 ·{" "}
                    {Object.keys(pending.workspace.notes).length} 篇笔记
                  </p>
                  <p>
                    备份时间：
                    {new Date(pending.exportedAt).toLocaleString("zh-CN")}
                  </p>
                  <p>将替换当前内容。替换前会自动保存当前内容的恢复快照。</p>
                  <div>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() =>
                        void apply(
                          pending.workspace,
                          "备份已恢复，原来的内容已保留为恢复快照。",
                        )
                      }
                    >
                      确认替换并恢复
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setPending(undefined)}
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}
              <section className="snapshot-section">
                <h3>
                  <FolderClock size={16} />
                  替换前的恢复快照
                </h3>
                <p>重新填写或恢复备份前，服务器会自动保留原内容的恢复快照。</p>
                {snapshots.length === 0 ? (
                  <span className="muted">还没有恢复快照</span>
                ) : (
                  snapshots.map((snapshot) => (
                    <div className="snapshot-row" key={snapshot.id}>
                      <div>
                        <strong>{snapshot.name || "未命名简历"}</strong>
                        <small>
                          {new Date(snapshot.createdAt).toLocaleString("zh-CN")}
                        </small>
                      </div>
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            downloadBackup(
                              await loadSnapshot(snapshot.id),
                              "恢复快照",
                            );
                          } catch (error) {
                            setMessage((error as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        <Download size={13} />
                        下载快照
                      </button>
                    </div>
                  ))
                )}
              </section>
              <section className="clear-section">
                <h3>准备好写自己的故事了吗？</h3>
                <p>
                  保留简历结构，从空白开始填写。当前内容会先保存为恢复快照。
                </p>
                {clearConfirm ? (
                  <div className="clear-confirm">
                    <span>确认后当前简历与笔记将被替换为空白内容。</span>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() =>
                        void apply(
                          createWorkspace(false),
                          "已创建空白简历，请关闭弹窗并切换「编辑简历」开始填写。",
                        )
                      }
                    >
                      确认从空白开始
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setClearConfirm(false)}
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => setClearConfirm(true)}
                  >
                    {w.example ? "清空示例并开始填写" : "从空白重新填写"} →
                  </button>
                )}
              </section>
            </>
          )}
          {message && (
            <p className="tool-message" role="status">
              {message}
            </p>
          )}
          {busy && (
            <p className="tool-message" role="status">
              正在处理，请稍候……
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
