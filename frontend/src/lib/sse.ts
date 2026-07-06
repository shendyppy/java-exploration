// SSE client token-aware via fetch + ReadableStream.
// Kenapa bukan EventSource: EventSource TIDAK bisa set header Authorization,
// padahal JWT kita lewat header. Jadi kita stream manual + parse frame SSE.
//
// Reconcile: onOpen dipanggil tiap koneksi berhasil (termasuk reconnect) →
// pemanggil wajib re-fetch daftar notifikasi di onOpen agar event yang lewat
// selama disconnect tetap ketahuan (SSE = best-effort, "at-least-once").

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type Handlers<T> = {
  onEvent: (data: T) => void;
  onOpen?: () => void;
  onError?: () => void;
};

export function openNotificationStream<T>(handlers: Handlers<T>): () => void {
  let stopped = false;
  let attempt = 0;
  let controller: AbortController | null = null;

  async function connect() {
    if (stopped) return;
    controller = new AbortController();
    const token =
      typeof window !== "undefined" ? localStorage.getItem("smbc.access_token") : null;

    try {
      const res = await fetch(`${API_BASE}/api/notifications/stream`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`SSE HTTP ${res.status}`);

      attempt = 0; // reset backoff setelah koneksi sukses
      handlers.onOpen?.();

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";

      while (!stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");

        let idx: number;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const frame = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const parsed = parseFrame(frame);
          if (parsed.event === "notification" && parsed.data) {
            try {
              handlers.onEvent(JSON.parse(parsed.data) as T);
            } catch {
              /* skip frame rusak */
            }
          }
        }
      }
    } catch {
      if (stopped) return;
      handlers.onError?.();
    }

    // Reconnect dengan exponential backoff (2s → 4s → … → cap 20s).
    if (!stopped) {
      attempt += 1;
      const backoff = Math.min(2000 * 2 ** (attempt - 1), 20000);
      setTimeout(() => connect(), backoff);
    }
  }

  connect();

  return () => {
    stopped = true;
    controller?.abort();
  };
}

function parseFrame(raw: string): { event?: string; data?: string } {
  let event: string | undefined;
  let data: string | undefined;
  for (const line of raw.split("\n")) {
    if (line.startsWith(":")) continue; // komentar (connected / heartbeat)
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data = (data ?? "") + line.slice(5).trim();
  }
  return { event, data };
}
