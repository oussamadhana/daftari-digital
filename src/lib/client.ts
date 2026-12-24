import { isMockActive, mockApi } from "@/lib/mock";

export async function api<T = unknown>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  // الوضع التجريبي المحلي: كل شيء يعمل داخل المتصفح بلا انتظار الخادم
  if (isMockActive()) {
    return mockApi<T>(path, options);
  }

  // مهلة قصيرة: لا تترك الشاشة معلّقة أبداً إذا انقطع الاتصال بالخادم
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  try {
    const res = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error ?? "تعذّر إتمام العملية، حاول مجدداً");
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("انتهت مهلة الاتصال بالخادم — تحقّق من الشبكة ثم أعد المحاولة");
    }
    if (err instanceof TypeError) {
      throw new Error("تعذّر الوصول إلى الخادم — أعد المحاولة بعد لحظات");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
