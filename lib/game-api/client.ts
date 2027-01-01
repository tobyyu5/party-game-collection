export type GameApiError = { message: string };
export type GameApiResult<T = unknown> = { data: T | null; error: GameApiError | null };
export type GameApiChannelStatus = "SUBSCRIBED" | "CLOSED" | "CHANNEL_ERROR" | "TIMED_OUT";

type BroadcastHandler = (message: { payload?: unknown }) => void;

export class GameApiChannel {
  private handlers: Array<{ event: string; callback: BroadcastHandler }> = [];
  private socket: WebSocket | null = null;
  private statusCallback?: (status: GameApiChannelStatus) => void;

  constructor(private readonly topic: string, private readonly playerId: string) {}

  on(type: "broadcast", filter: { event: string }, callback: BroadcastHandler): this {
    if (type === "broadcast") this.handlers.push({ event: filter.event, callback });
    return this;
  }

  subscribe(callback?: (status: GameApiChannelStatus) => void): this {
    this.statusCallback = callback;
    const roomCode = this.topic.startsWith("reaction:") ? this.topic.slice("reaction:".length) : "";
    const base = getApiBaseUrl();
    if (!roomCode || !this.playerId || !base || typeof WebSocket === "undefined") {
      this.statusCallback?.("CHANNEL_ERROR");
      return this;
    }
    const endpoint = new URL(`/api/rooms/${encodeURIComponent(roomCode)}/ws`, base);
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    try {
      this.socket = new WebSocket(endpoint.toString());
      this.socket.onopen = () => this.socket?.send(JSON.stringify({ type: "auth", player_id: this.playerId }));
      this.socket.onclose = () => this.statusCallback?.("CLOSED");
      this.socket.onerror = () => this.statusCallback?.("CHANNEL_ERROR");
      this.socket.onmessage = event => {
        try {
          const message = JSON.parse(String(event.data)) as { type?: string; event?: string; payload?: unknown };
          if (message.type === "snapshot") this.statusCallback?.("SUBSCRIBED");
          if (message.type === "broadcast" && message.event) {
            for (const handler of this.handlers) if (handler.event === message.event) handler.callback({ payload: message.payload });
          } else if ((message.type === "room_update" || message.type === "snapshot") && this.handlers[0]) {
            this.handlers[0].callback({ payload: message });
          }
        } catch {
          // Ignore malformed event frames; the authoritative RPC poll remains the recovery path.
        }
      };
    } catch {
      this.statusCallback?.("CHANNEL_ERROR");
    }
    return this;
  }

  unsubscribe(): Promise<"ok"> {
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
