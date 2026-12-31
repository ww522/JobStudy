export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(import.meta.env.BASE_URL + "api/" + path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "无法连接服务器，当前编辑仍保留在页面中，请检查网络后重试。",
    );
  }
  let data: unknown;
  if (response.headers.get("Content-Type")?.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      throw new ApiError(response.status, "服务器响应格式有误，请稍后重试。");
    }
  }
  if (!response.ok) {
    if (response.status === 401 && path !== "login")
      window.dispatchEvent(new Event("jobstudy:login-required"));
    const message = (data as { message?: string } | undefined)?.message;
    throw new ApiError(
      response.status,
      message ??
        (response.status === 413
          ? "内容过大，请减少图片后再保存。"
          : "服务器请求失败，请稍后重试。"),
    );
  }
  return data as T;
}
export const login = (password: string) =>
  api<{ authenticated: boolean }>("login", "POST", { password });
export const logout = () => api("logout", "POST");
