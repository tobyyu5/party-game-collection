export type GameApiError = { message: string };
export type GameApiResult<T = unknown> = { data: T | null; error: GameApiError | null };
export type GameApiChannelStatus = "SUBSCRIBED" | "CLOSED" | "CHANNEL_ERROR" | "TIMED_OUT";

type BroadcastHandler = (message: { payload?: unknown }) => void;

export class GameApiChannel {
  private handlers: Array<{ event: string; callback: BroadcastHandler }> = [];
  private socket: WebSocket | null = null;
  private statusCallback?: (status: GameApiChannelStatus) => void;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private stopped = false;

  constructor(private readonly topic: string, private readonly playerId: string) {}

  on(type: "broadcast", filter: { event: string }, callback: BroadcastHandler): this {
    if (type === "broadcast") this.handlers.push({ event: filter.event, callback });
    return this;
  }

  subscribe(callback?: (status: GameApiChannelStatus) => void): this {
    this.statusCallback = callback;
    this.stopped = false;
    this.reconnectAttempts = 0;
    this.connect();
    return this;
  }

  private connect(): void {
    const roomCode = this.topic.startsWith("reaction:")
      ? this.topic.slice("reaction:".length)
      : this.topic.startsWith("room:")
        ? this.topic.slice("room:".length)
        : "";
    const base = getApiBaseUrl();
    if (!roomCode || !this.playerId || !base || typeof WebSocket === "undefined") {
      this.statusCallback?.("CHANNEL_ERROR");
      return;
    }
    const endpoint = new URL(`/api/rooms/${encodeURIComponent(roomCode)}/ws`, base);
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    try {
      const socket = new WebSocket(endpoint.toString());
      this.socket = socket;
      socket.onopen = () => socket.send(JSON.stringify({ type: "auth", player_id: this.playerId }));
      socket.onclose = event => {
        if (this.socket === socket) this.socket = null;
        if (this.stopped) return;
        if (event.code === 1008 || event.code === 1003) {
          this.statusCallback?.("CHANNEL_ERROR");
          return;
        }
        this.statusCallback?.("CLOSED");
        this.scheduleReconnect();
      };
      socket.onerror = () => this.statusCallback?.("CHANNEL_ERROR");
      socket.onmessage = event => {
        try {
          const message = JSON.parse(String(event.data)) as { type?: string; event?: string; payload?: unknown; data?: unknown };
          if (message.type === "snapshot") {
            this.reconnectAttempts = 0;
            for (const handler of this.handlers) {
              if (handler.event === "room_snapshot") handler.callback({ payload: message.data });
            }
            this.statusCallback?.("SUBSCRIBED");
          }
          if (message.type === "broadcast" && message.event) {
            for (const handler of this.handlers) if (handler.event === message.event) handler.callback({ payload: message.payload });
          }
        } catch {
          // Ignore malformed event frames; the next reconnect snapshot restores the latest state.
        }
      };
    } catch {
      this.statusCallback?.("CHANNEL_ERROR");
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    const delay = Math.min(15_000, 1_000 * (2 ** Math.min(this.reconnectAttempts, 4)));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  unsubscribe(): Promise<"ok"> {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.socket?.close();
    this.socket = null;
    this.statusCallback?.("CLOSED");
    return Promise.resolve("ok");
  }
}

function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GAME_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

export function getGameApiClient() {
  return {
    async rpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<GameApiResult<T>> {
      const base = getApiBaseUrl();
      if (!base) return { data: null, error: { message: "多人連線服務尚未設定。" } };
      try {
        const response = await fetch(`${base}/api/rpc`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ name, args }),
        });
        const result = await response.json() as GameApiResult<T>;
        if (!response.ok && !result.error) return { data: null, error: { message: `API request failed (${response.status}).` } };
        return result;
      } catch (error) {
        return { data: null, error: { message: error instanceof Error ? error.message : "多人連線服務暫時無法連線。" } };
      }
    },
    channel(topic: string, options?: { playerId?: string }) {
      return new GameApiChannel(topic, options?.playerId ?? "");
    },
    async removeChannel(channel: GameApiChannel): Promise<"ok"> {
      return channel.unsubscribe();
    },
  };
}
