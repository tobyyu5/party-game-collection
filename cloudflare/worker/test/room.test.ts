import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) { this.ctx = ctx; this.env = env; }
  },
}));
import { RoomDurableObject } from "../src/room";

class MemoryStorage {
  private values = new Map<string, unknown>();
  alarmTime: number | null = null;
  async get<T>(key: string): Promise<T | undefined> { return this.values.get(key) as T | undefined; }
  async put<T>(key: string, value: T): Promise<void> { this.values.set(key, structuredClone(value)); }
  async delete(key: string): Promise<boolean> { return this.values.delete(key); }
  async deleteAll(): Promise<void> { this.values.clear(); }
  async setAlarm(time: number): Promise<void> { this.alarmTime = time; }
  async deleteAlarm(): Promise<void> { this.alarmTime = null; }
}

function makeRoomObject() {
  const storage = new MemoryStorage();
  const sockets: WebSocket[] = [];
  const ctx = {
    storage,
    blockConcurrencyWhile: async (callback: () => Promise<void>) => callback(),
    getWebSockets: () => sockets,
    acceptWebSocket: (socket: WebSocket) => { sockets.push(socket); },
  };
  return new RoomDurableObject(ctx as unknown as DurableObjectState, {});
}

async function rpc(object: RoomDurableObject, name: string, args: Record<string, unknown>, roomCode = "ABC234") {
  const response = await object.fetch(new Request("https://room.internal/rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, args, roomCode }),
  }));
  return { status: response.status, body: await response.json() as { data: unknown; error: { message: string } | null } };
}

describe("RoomDurableObject shared room lifecycle", () => {
  it("creates, joins, synchronizes, and settles a Most Likely room", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", {
      p_game_slug: "most-likely",
      p_display_name: "Host",
      p_max_players: 20,
    });
    expect(created.status).toBe(200);
    const host = created.body.data as { player_id: string; room_code: string };
    expect(host.room_code).toBe("ABC234");

    const joined = await rpc(room, "join_party_room", {
      p_room_code: "ABC234",
      p_display_name: "Guest",
    });
    expect(joined.status).toBe(200);
    const guest = joined.body.data as { player_id: string };

    const duplicate = await rpc(room, "join_party_room", {
      p_room_code: "ABC234",
      p_display_name: " guest ",
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.error?.message).toContain("already taken");

    const deck = await rpc(room, "set_most_likely_deck", {
      p_room_code: "ABC234",
      p_player_id: host.player_id,
      p_deck_id: "spicy",
    });
    expect(deck.body.data).toBe(true);

    const started = await rpc(room, "start_party_game", {
      p_room_code: "ABC234",
      p_player_id: host.player_id,
    });
    expect(started.body.data).toBe(true);

    const vote1 = await rpc(room, "submit_party_vote", {
      p_room_code: "ABC234",
      p_player_id: host.player_id,
      p_target_player_id: guest.player_id,
    });
    const vote2 = await rpc(room, "submit_party_vote", {
      p_room_code: "ABC234",
      p_player_id: guest.player_id,
      p_target_player_id: host.player_id,
    });
    expect(vote1.body.data).toBe(true);
    expect(vote2.body.data).toBe(true);

    const revealed = await rpc(room, "reveal_party_results", {
      p_room_code: "ABC234",
      p_player_id: host.player_id,
    });
    expect(revealed.body.data).toBe(true);

    const snapshot = await rpc(room, "get_party_room_state", {
      p_room_code: "ABC234",
      p_player_id: guest.player_id,
    });
    expect((snapshot.body.data as { phase: string }).phase).toBe("result");
    expect((snapshot.body.data as { state: { question_deck: string } }).state.question_deck).toBe("spicy");
  });




  it("serializes concurrent writes and rejects a stale competing revision", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", { p_game_slug: "know-me", p_display_name: "Host" });
    const host = created.body.data as { player_id: string };
    const joined = await rpc(room, "join_party_room", { p_room_code: "ABC234", p_display_name: "Guest" });
    const guest = joined.body.data as { player_id: string };

    const write = (playerId: string, answer: string) => rpc(room, "save_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "know-me",
      p_player_id: playerId,
      p_expected_revision: 0,
      p_phase: "question",
      p_round_number: 1,
      p_state: { question: "test" },
      p_private_state: { answer },
    });
    const results = await Promise.all([write(host.player_id, "A"), write(guest.player_id, "B")]);
    expect(results.filter(result => result.status === 200)).toHaveLength(1);
    expect(results.filter(result => result.status === 400)).toHaveLength(1);
  });

  it("authenticates WebSockets before sending snapshots or room broadcasts", async () => {
    class FakeSocket {
      attachment: { playerId?: string | null } | null = { playerId: null };
      messages: string[] = [];
      closed = false;
      serializeAttachment(value: { playerId?: string | null }) { this.attachment = value; }
      deserializeAttachment() { return this.attachment; }
      send(value: string) { this.messages.push(value); }
      close() { this.closed = true; }
    }
    const storage = new MemoryStorage();
    const sockets: WebSocket[] = [];
    const ctx = {
      storage,
      blockConcurrencyWhile: async (callback: () => Promise<void>) => callback(),
      getWebSockets: () => sockets,
      acceptWebSocket: (socket: WebSocket) => { sockets.push(socket); },
    };
    const room = new RoomDurableObject(ctx as unknown as DurableObjectState, {});
    const created = await rpc(room, "create_party_room", { p_game_slug: "most-likely", p_display_name: "Host" });
    const host = created.body.data as { player_id: string };

    const valid = new FakeSocket();
    const invalid = new FakeSocket();
    sockets.push(valid as unknown as WebSocket, invalid as unknown as WebSocket);
    await room.webSocketMessage(valid as unknown as WebSocket, JSON.stringify({ type: "auth", player_id: host.player_id }));
    await room.webSocketMessage(invalid as unknown as WebSocket, JSON.stringify({ type: "auth", player_id: "not-a-member" }));

    expect(valid.messages.some(message => JSON.parse(message).type === "snapshot")).toBe(true);
    expect(invalid.closed).toBe(true);

    await rpc(room, "join_party_room", { p_room_code: "ABC234", p_display_name: "Guest" });
    expect(valid.messages.length).toBeGreaterThan(1);
    expect(invalid.messages.length).toBe(0);
  });

  it("pushes personalized room snapshots over WebSocket without polling", async () => {
    class FakeSocket {
      attachment: { playerId?: string | null } | null = { playerId: null };
      messages: string[] = [];
      serializeAttachment(value: { playerId?: string | null }) { this.attachment = value; }
      deserializeAttachment() { return this.attachment; }
      send(value: string) { this.messages.push(value); }
      close() {}
    }
    const storage = new MemoryStorage();
    const sockets: WebSocket[] = [];
    const ctx = {
      storage,
      blockConcurrencyWhile: async (callback: () => Promise<void>) => callback(),
      getWebSockets: () => sockets,
      acceptWebSocket: (socket: WebSocket) => { sockets.push(socket); },
    };
    const room = new RoomDurableObject(ctx as unknown as DurableObjectState, {});
    const created = await rpc(room, "create_party_room", { p_game_slug: "know-me", p_display_name: "Host" });
    const host = created.body.data as { player_id: string };
    const socket = new FakeSocket();
    sockets.push(socket as unknown as WebSocket);
    await room.webSocketMessage(socket as unknown as WebSocket, JSON.stringify({ type: "auth", player_id: host.player_id }));
    expect(socket.messages.some(message => JSON.parse(message).type === "snapshot")).toBe(true);

    await rpc(room, "join_party_room", { p_room_code: "ABC234", p_display_name: "Guest" });
    const pushed = JSON.parse(socket.messages.at(-1)!) as { type: string; event: string; payload: { players: unknown[] } };
    expect(pushed.type).toBe("broadcast");
    expect(pushed.event).toBe("room_update");
    expect(pushed.payload.players).toHaveLength(2);
  });

  it("expires a room ten minutes after the host WebSocket disconnects", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-02T00:00:00.000Z"));
    try {
      const storage = new MemoryStorage();
      const sockets: WebSocket[] = [];
      const ctx = {
        storage,
        blockConcurrencyWhile: async (callback: () => Promise<void>) => callback(),
        getWebSockets: () => sockets,
        acceptWebSocket: (socket: WebSocket) => { sockets.push(socket); },
      };
      const room = new RoomDurableObject(ctx as unknown as DurableObjectState, {});
      const created = await rpc(room, "create_party_room", { p_game_slug: "most-likely", p_display_name: "Host" });
      const host = created.body.data as { player_id: string };
      const joined = await rpc(room, "join_party_room", { p_room_code: "ABC234", p_display_name: "Guest" });
      const guest = joined.body.data as { player_id: string };

      class FakeSocket {
        attachment: { playerId?: string | null } | null = { playerId: host.player_id };
        messages: string[] = [];
        serializeAttachment(value: { playerId?: string | null }) { this.attachment = value; }
        deserializeAttachment() { return this.attachment; }
        send(value: string) { this.messages.push(value); }
        close() {}
      }
      const socket = new FakeSocket();
      sockets.push(socket as unknown as WebSocket);
      await room.webSocketClose(socket as unknown as WebSocket);
      expect(storage.alarmTime).toBe(Date.now() + 10 * 60 * 1000);

      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      await room.alarm();
      const afterExpiry = await rpc(room, "get_party_game_session", {
        p_room_code: "ABC234", p_game_slug: "most-likely", p_player_id: guest.player_id,
      });
      expect(afterExpiry.status).toBe(400);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps private game state scoped to each player and redacts Whodunit runoff data", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", {
      p_game_slug: "whodunit",
      p_display_name: "Host",
      p_max_players: 4,
    });
    const host = created.body.data as { player_id: string };
    const joined = await rpc(room, "join_party_room", {
      p_room_code: "ABC234",
      p_display_name: "Guest",
    });
    const guest = joined.body.data as { player_id: string };

    const initialized = await rpc(room, "set_party_game_private_states", {
      p_room_code: "ABC234",
      p_game_slug: "whodunit",
      p_player_id: host.player_id,
      p_private_states: {
        [host.player_id]: { role: "host-secret", vote: "guest" },
        [guest.player_id]: { role: "guest-secret", vote: "host", runoffVote: "host" },
      },
    });
    expect(initialized.body.data).toBe(2);

    const guestPrivate = await rpc(room, "get_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "whodunit",
      p_player_id: guest.player_id,
    });
    const guestData = guestPrivate.body.data as { private_states: Record<string, Record<string, unknown>> };
    expect(Object.keys(guestData.private_states)).toEqual([guest.player_id]);
    expect(guestData.private_states[guest.player_id].role).toBe("guest-secret");

    const hostAdvanced = await rpc(room, "save_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "whodunit",
      p_player_id: host.player_id,
      p_phase: "runoff",
      p_round_number: 1,
      p_state: { runoffCandidates: [0] },
      p_private_state: { role: "host-secret", vote: "guest" },
      p_expected_revision: 0,
    });
    expect(hostAdvanced.status).toBe(200);

    const runoff = await rpc(room, "get_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "whodunit",
      p_player_id: guest.player_id,
    });
    const runoffData = runoff.body.data as { private_states: Record<string, Record<string, unknown>> };
    expect(runoffData.private_states[guest.player_id].vote).toBe("host");
    expect(runoffData.private_states[guest.player_id].runoffVote).toBe("host");
    expect(runoffData.private_states[guest.player_id].role).toBeUndefined();

    const stale = await rpc(room, "save_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "whodunit",
      p_player_id: guest.player_id,
      p_phase: "question",
      p_round_number: 1,
      p_state: {},
      p_private_state: {},
      p_expected_revision: 0,
    });
    expect(stale.status).toBe(400);
    expect(stale.body.error?.message).toContain("changed");
  });

  it("rejects non-members and preserves the room when the host disconnects", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", {
      p_game_slug: "most-likely",
      p_display_name: "Host",
    });
    const host = created.body.data as { player_id: string };

    const joined = await rpc(room, "join_party_room", {
      p_room_code: "ABC234",
      p_display_name: "Guest",
    });
    const guest = joined.body.data as { player_id: string };

    const denied = await rpc(room, "get_party_room_state", {
      p_room_code: "ABC234",
      p_player_id: "not-a-member",
    });
    expect(denied.status).toBe(400);

    const left = await rpc(room, "leave_party_game_room", {
      p_room_code: "ABC234",
      p_game_slug: "most-likely",
      p_player_id: host.player_id,
    });
    expect(left.body.data).toBe(true);

    const snapshot = await rpc(room, "get_party_game_session", {
      p_room_code: "ABC234",
      p_game_slug: "most-likely",
      p_player_id: guest.player_id,
    });
    expect(snapshot.status).toBe(200);
    const data = snapshot.body.data as { players: Array<{ id: string; is_connected: boolean }> };
    expect(data.players.find(player => player.id === host.player_id)?.is_connected).toBe(false);
  });
});
