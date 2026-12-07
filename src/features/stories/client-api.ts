export class StoryRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function storyRequest<T>(path: string, options: {
  method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean;
} = {}): Promise<T> {
  const file = options.body instanceof Blob ? options.body : undefined;
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? "GET", signal: options.signal, keepalive: options.keepalive,
    headers: file || options.body === undefined ? {} : { "Content-Type": "application/json" },
    body: file ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new StoryRequestError(response.status, result?.error?.message ?? "Yêu cầu chưa hoàn tất. Vui lòng thử lại.");
  }
  return result.data as T;
}

export function storyMessage(error: unknown) {
  return error instanceof StoryRequestError ? error.message : "Không kết nối được với máy chủ.";
}
