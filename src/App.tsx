import { lazy, Suspense, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import {
  Bookmark,
  Check,
  CircleAlert,
  Cloud,
  LogOut,
  RotateCcw,
} from "lucide-react";
import { useWorkspace } from "./store";
import { targets } from "./model";
import { Resume } from "./Resume";
import { DataTools } from "./DataTools";
import { logout } from "./api";
const Prepare = lazy(() =>
  import("./Prepare").then((module) => ({ default: module.Prepare })),
);
export function App() {
  const { workspace, saveState, retry, error, conflict, flush } =
    useWorkspace();
  const [logoutError, setLogoutError] = useState("");
  const { pathname } = useLocation();
  const preview = pathname === "/preview";
  const all = targets(workspace);
  const next =
    all.find((t) => workspace.notes[t.id]?.status === "working") ??
    all.find((t) => workspace.notes[t.id]?.status !== "ready") ??
    all[0];
  return (
    <div className={"app" + (preview ? " is-preview" : "")}>
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" to="/" aria-label="简历研习室首页">
            <Bookmark className="brand-icon" size={27} strokeWidth={2} />
            <span>简历研习室</span>
          </Link>
          {!preview && (
            <nav className="primary-nav" aria-label="工作区导航">
              <Link
                className={pathname === "/" ? "active" : ""}
                aria-current={pathname === "/" ? "page" : undefined}
                to="/"
              >
                我的简历
              </Link>
              {next ? (
                <Link
                  className={pathname.startsWith("/prepare/") ? "active" : ""}
                  aria-current={
                    pathname.startsWith("/prepare/") ? "page" : undefined
                  }
                  to={
                    pathname.startsWith("/prepare/")
                      ? pathname
                      : "/prepare/" + next.id
                  }
                >
                  面试准备
                </Link>
              ) : (
                <span className="nav-disabled" title="先在简历中添加技能或项目">
                  面试准备
                </span>
              )}
            </nav>
          )}
          {preview && <span className="preview-label">简历预览</span>}
          <div className="topbar-right">
            <div className={"save-indicator " + saveState} role="status">
              {saveState === "saved" ? (
                <Check size={14} />
              ) : saveState === "error" ? (
                <CircleAlert size={14} />
              ) : (
                <RotateCcw size={14} />
              )}
              <span>
                {saveState === "saved"
                  ? "已保存到服务器"
                  : saveState === "error"
                    ? "保存失败"
                    : "正在保存"}
              </span>
              {saveState === "error" && (
                <button
                  className="text-button"
                  onClick={conflict ? () => window.location.reload() : retry}
                >
                  {conflict ? "重新加载" : "重试"}
                </button>
              )}
            </div>
            {pathname === "/" && <DataTools />}
            {!preview && (
              <button
                className="icon-button"
                aria-label="退出登录"
                title="退出登录"
                disabled={saveState !== "saved"}
                onClick={async () => {
                  try {
                    await flush();
                    await logout();
                    window.location.reload();
                  } catch (error) {
                    setLogoutError((error as Error).message);
                  }
                }}
              >
                <LogOut size={17} />
              </button>
            )}
          </div>
        </div>
      </header>
      {(error || logoutError) && (
        <div className="save-error-banner" role="alert">
          <span>
            {error || logoutError}
            {conflict &&
              " 当前页面内容仍然保留，可在「备份与恢复」中导出后再重新加载。"}
          </span>
        </div>
      )}
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Resume />} />
          <Route path="/preview" element={<Resume preview />} />
          <Route
            path="/prepare/:id"
            element={
              <Suspense
                fallback={<div className="empty-state">正在打开准备笔记……</div>}
              >
                <Prepare />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <div className="empty-state">
                <h1>没有找到这个页面</h1>
                <Link to="/">返回简历</Link>
              </div>
            }
          />
        </Routes>
      </main>
      {!preview && (
        <footer className="workspace-footer">
          <span>
            <Cloud size={14} />
            内容持久保存在服务器
          </span>
          <span>你的经历，你的准备。</span>
        </footer>
      )}
    </div>
  );
}
