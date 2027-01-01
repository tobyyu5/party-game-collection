import { describe, expect, it } from "vitest";
import { RoomDurableObject } from "../src/room";

class MemoryStorage {
  private values = new Map<string, unknown>();
  async get<T>(key: string): Promise<T | undefined> { return this.values.get(key) as T | undefined; }
  async put<T>(key: string, value: T): Promise<void> { this.values.set(key, structuredClone(value)); }
  async delete(key: string): Promise<boolean> { return this.values.delete(key); }
  async deleteAll(): Promise<void> { this.values.clear(); }
  async setAlarm(_time: number): Promise<void> {}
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
