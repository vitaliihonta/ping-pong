export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options: { signal?: AbortSignal; body?: object; photo?: Blob } = {},
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    redirect: "manual",
    ...(options.signal && { signal: options.signal }),
    ...(options.photo && {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: options.photo,
    }),
    ...(options.body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(options.body),
    }),
  }).catch((error: unknown) => {
    if (options.signal?.aborted) throw error;
    throw new ApiError("Could not reach the server. Try again.", 0);
  });

  if (response.status === 401 || response.type === "opaqueredirect") {
    throw new ApiError("Sign in again to continue.", 401);
  }
  if (!response.ok) {
    const body: { message?: string } | null = await response
      .json()
      .catch(() => null);
    throw new ApiError(
      body?.message ?? "The request failed. Try again.",
      response.status,
    );
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(
      "The server returned an unexpected response. Try again.",
      response.status,
    );
  }
  return response.json();
}
