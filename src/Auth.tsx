import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Bookmark, LockKeyhole } from "lucide-react";
import { api, login } from "./api";

function LoginForm({
  onSuccess,
  reauthenticate,
}: {
  onSuccess: () => void;
  reauthenticate: boolean;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(password);
      setPassword("");
      onSuccess();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="login-card">
      <Bookmark size={34} className="brand-icon" />
      <div className="login-heading">
        <h1>{reauthenticate ? "重新验证访问密码" : "简历研习室"}</h1>
        <p>
          {reauthenticate
            ? "页面中的编辑仍然保留，登录后请重试保存。"
            : "输入访问密码，打开你的简历与准备笔记。"}
        </p>
      </div>
      <form onSubmit={(event) => void submit(event)}>
        <label htmlFor="access-password">访问密码</label>
        <input
          id="access-password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          maxLength={1024}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button className="button primary" disabled={busy} type="submit">
          <LockKeyhole size={15} />
          {busy ? "正在验证…" : "进入研习室"}
        </button>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="login-footnote">内容保存在服务器 · 仅供个人访问</p>
    </section>
  );
}
export function SessionGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "login" | "ready" | "error">(
    "checking",
  );
  const [reauthenticate, setReauthenticate] = useState(false);
  const [error, setError] = useState("");
  const check = async () => {
    setState("checking");
    try {
      const result = await api<{ authenticated: boolean }>("session");
      setState(result.authenticated ? "ready" : "login");
    } catch (error) {
      setError((error as Error).message);
      setState("error");
    }
  };
  useEffect(() => {
    void check();
    const requireLogin = () => setReauthenticate(true);
    window.addEventListener("jobstudy:login-required", requireLogin);
    return () =>
      window.removeEventListener("jobstudy:login-required", requireLogin);
  }, []);
  if (state === "checking")
    return (
      <div className="loading">
        <h2>正在连接研习室</h2>
      </div>
    );
  if (state === "error")
    return (
      <div className="loading">
        <h2>暂时无法连接服务器</h2>
        <p>{error}</p>
        <button className="button secondary" onClick={() => void check()}>
          重试连接
        </button>
      </div>
    );
  if (state === "login")
    return (
      <main className="login-page">
        <LoginForm reauthenticate={false} onSuccess={() => setState("ready")} />
      </main>
    );
  return (
    <>
      {children}
      {reauthenticate && (
        <div
          className="login-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="重新登录"
        >
          <LoginForm
            reauthenticate
            onSuccess={() => {
              setReauthenticate(false);
              window.dispatchEvent(new Event("jobstudy:authenticated"));
            }}
          />
        </div>
      )}
    </>
  );
}
