import { RoomDurableObject } from "./room";
export { RoomDurableObject };
import { normalizeRoomCode } from "./validation";
import type { RoomDurableObject } from "./room";
export interface Env {
  ROOMS: DurableObjectNamespace<RoomDurableObject>;
  APP_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
}

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;
const REACTION_CODE_LENGTH = 8;

function makeRoomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, value => ROOM_CODE_ALPHABET[value % ROOM_CODE_ALPHABET.length]).join("");
}

function isAllowedOrigin(origin: string, env: Env): boolean {
  if (!origin) return false;
  const allowed = new Set([
    env.APP_ORIGIN ?? "",
    ...(env.ALLOWED_ORIGINS ?? "").split(",").map(value => value.trim()).filter(Boolean),
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);
  return allowed.has(origin) || /^https:\/\/[a-z0-9-]*party-game-collection[a-z0-9-]*\.pages\.dev$/i.test(origin);
}

function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get("Origin") ?? "";
  const headers = new Headers({
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  });
  if (isAllowedOrigin(origin, env)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function jsonResponse(request: Request, env: Env, body: unknown, status = 200): Response {
  const headers = corsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    if (url.pathname === "/health") return jsonResponse(request, env, { ok: true, service: "party-game-api", version: "0.1.0" });
    const wsMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{6}|[A-Z0-9]{8})\/ws$/);
    if (wsMatch && request.method === "GET" && request.headers.get("Upgrade") === "websocket") {
      const origin = request.headers.get("Origin") ?? "";
      if (!isAllowedOrigin(origin, env)) return new Response("Origin not allowed.", { status: 403 });
      const code = wsMatch[1];
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(new Request("https://room.internal/ws", { method: "GET", headers: request.headers }));
    }
    if (url.pathname !== "/api/rpc" || request.method !== "POST") {
      return jsonResponse(request, env, { data: null, error: { message: "Not found." } }, 404);
    }

    let payload: { name?: unknown; args?: unknown };
    try {
      payload = await request.json() as { name?: unknown; args?: unknown };
    } catch {
      return jsonResponse(request, env, { data: null, error: { message: "Invalid JSON request." } }, 400);
    }
    if (typeof payload.name !== "string" || !payload.name || !payload.args || typeof payload.args !== "object" || Array.isArray(payload.args)) {
      return jsonResponse(request, env, { data: null, error: { message: "RPC name and argument object are required." } }, 400);
    }

    const name = payload.name;
    const args = payload.args as Record<string, unknown>;
    const isCreate = name === "create_party_room" || name === "reaction_test_create_room";
    const isJoin = name === "join_party_room" || name === "reaction_test_join_room";
    if (!isCreate && !isJoin && typeof args.p_room_code !== "string") {
      return jsonResponse(request, env, { data: null, error: { message: "Room code is required." } }, 400);
    }

    if (isCreate) {
      const length = name === "reaction_test_create_room" ? REACTION_CODE_LENGTH : ROOM_CODE_LENGTH;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const roomCode = makeRoomCode(length);
        const id = env.ROOMS.idFromName(roomCode);
        const stub = env.ROOMS.get(id);
        const result = await stub.fetch("https://room.internal/rpc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, args, roomCode }),
        });
        if (result.status === 409) continue;
        return jsonResponse(request, env, await result.json(), result.status);
      }
      return jsonResponse(request, env, { data: null, error: { message: "Could not allocate a unique room code. Please try again." } }, 503);
    }

    let roomCode: string;
    try {
      roomCode = normalizeRoomCode(args.p_room_code);
    } catch (error) {
      return jsonResponse(request, env, { data: null, error: { message: error instanceof Error ? error.message : "Room code format is invalid." } }, 400);
    }
    const stub = env.ROOMS.get(env.ROOMS.idFromName(roomCode));
    const result = await stub.fetch("https://room.internal/rpc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, args, roomCode }),
    });
    return jsonResponse(request, env, await result.json(), result.status);
  },
};

