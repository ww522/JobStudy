import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Workspace } from "./model";
import { loadWorkspace, saveWorkspace, replaceWorkspace } from "./storage";
import { ApiError } from "./api";
type SaveState = "loading" | "saving" | "saved" | "error";
interface Store {
  workspace: Workspace;
  update: (fn: (workspace: Workspace) => Workspace) => void;
  saveState: SaveState;
  error: string;
  conflict: boolean;
  retry: () => void;
  flush: () => Promise<void>;
  replace: (next: Workspace) => Promise<void>;
}
const Context = createContext<Store | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const latest = useRef<Workspace | undefined>(undefined);
  const pending = useRef<Workspace | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revision = useRef(0);
  const conflictError = useRef<Error | undefined>(undefined);
  const report = (failure: unknown) => {
    const value = failure as Error;
    if (value instanceof ApiError && value.status === 409) {
      conflictError.current = value;
      setConflict(true);
    }
    setError(value.message);
    setSaveState("error");
  };
  const load = async () => {
    setSaveState("loading");
    setError("");
    try {
      const value = await loadWorkspace();
      latest.current = value;
      setWorkspace(value);
      setSaveState("saved");
    } catch (failure) {
      report(failure);
    }
  };
  const persist = () => {
    clearTimeout(timer.current);
    if (conflictError.current) return Promise.reject(conflictError.current);
    const value = pending.current;
    if (!value) return queue.current;
    pending.current = undefined;
    const current = revision.current;
    setSaveState("saving");
    setError("");
    const task = queue.current.catch(() => {}).then(() => saveWorkspace(value));
    queue.current = task;
    void task.then(
      () => {
        if (current === revision.current) {
          setSaveState("saved");
          setError("");
        }
      },
      (failure) => {
        if (
          current === revision.current ||
          (failure instanceof ApiError && failure.status === 409)
        )
          report(failure);
      },
    );
    return task;
  };
  useEffect(() => {
    void load();
    const authenticated = () => {
      if (!latest.current) void load();
    };
    window.addEventListener("jobstudy:authenticated", authenticated);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("jobstudy:authenticated", authenticated);
    };
  }, []);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (saveState === "saving" || saveState === "error")
        event.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [saveState]);
  if (!workspace)
    return (
      <div className="loading">
        <span className="brand-mark">研</span>
        <h2>
          {saveState === "error" ? "无法读取服务器数据" : "正在打开你的研习室"}
        </h2>
        <p>
          {saveState === "error" ? error : "正在读取服务器中的简历与笔记。"}
        </p>
        {saveState === "error" && (
          <button className="button secondary" onClick={() => void load()}>
            重试读取
          </button>
        )}
      </div>
    );
  return (
    <Context.Provider
      value={{
        workspace,
        saveState,
        error,
        conflict,
        update: (fn) => {
          const next = fn(latest.current!);
          latest.current = next;
          pending.current = next;
          setWorkspace(next);
          revision.current++;
          if (conflictError.current) return;
          setSaveState("saving");
          setError("");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            void persist().catch(() => {});
          }, 450);
        },
        retry: () => {
          pending.current = latest.current;
          void persist().catch(() => {});
        },
        flush: persist,
        replace: async (next) => {
          await persist();
          setSaveState("saving");
          setError("");
          const task = queue.current.then(() => replaceWorkspace(next));
          queue.current = task;
          try {
            await task;
            latest.current = next;
            setWorkspace(next);
            revision.current++;
            setSaveState("saved");
          } catch (failure) {
            report(failure);
            throw failure;
          }
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("WorkspaceProvider missing");
  return value;
}
