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
  async get<T>(key: string): Promise<T | undefined> { return this.values.get(key) as T | undefined; }
  async put<T>(key: string, value: T): Promise<void> { this.values.set(key, structuredClone(value)); }
  async delete(key: string): Promise<boolean> { return this.values.delete(key); }
  async deleteAll(): Promise<void> { this.values.clear(); }
  async setAlarm(_time: number): Promise<void> {}
}

function makeRoomObject() {
  const storage = new MemoryStorage();
  const ctx = {
    storage,
    blockConcurrencyWhile: async (callback: () => Promise<void>) => callback(),
    getWebSockets: () => [] as WebSocket[],
    acceptWebSocket: (_socket: WebSocket) => {},
  };
  return new RoomDurableObject(ctx as unknown as DurableObjectState, {});
}

async function rpc(object: RoomDurableObject, name: string, args: Record<string, unknown>, roomCode: string) {
  const response = await object.fetch(new Request("https://room.internal/rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, args, roomCode }),
  }));
  return { status: response.status, body: await response.json() as { data: unknown; error: { message: string } | null } };
}

describe("Undercover Durable Object flow", () => {
  it("assigns private roles and advances all reveal/turn confirmations", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", { p_game_slug: "undercover", p_display_name: "Host", p_max_players: 12 }, "ABC234");
    const host = created.body.data as { player_id: string };
    const ids = [host.player_id];
    for (const name of ["Guest 1", "Guest 2", "Guest 3"]) {
      const joined = await rpc(room, "join_party_room", { p_room_code: "ABC234", p_display_name: name }, "ABC234");
      ids.push((joined.body.data as { player_id: string }).player_id);
    }

    const configured = await rpc(room, "configure_undercover_room", {
      p_room_code: "ABC234", p_player_id: host.player_id, p_mode: "classic",
      p_civilians: 2, p_undercover: 1, p_blank: 1,
    }, "ABC234");
    expect(configured.body.data).toBe(true);
    const started = await rpc(room, "start_undercover_game", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
    expect(started.body.data).toBe(true);

    for (const playerId of ids) {
      const state = await rpc(room, "get_undercover_room_state", { p_room_code: "ABC234", p_player_id: playerId }, "ABC234");
      const privateState = state.body.data as { my_role: string | null; my_word: string | null };
      expect(["civilian", "undercover", "blank"]).toContain(privateState.my_role);
      if (privateState.my_role === "blank") expect(privateState.my_word).toBeNull();
      else expect(privateState.my_word).toBeTruthy();
      const ready = await rpc(room, "undercover_confirm_role", { p_room_code: "ABC234", p_player_id: playerId }, "ABC234");
      expect(ready.body.data).toBe(true);
    }

    let state = await rpc(room, "get_undercover_room_state", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
    expect((state.body.data as { phase: string }).phase).toBe("expression");
    for (let turn = 0; turn < ids.length; turn += 1) {
      state = await rpc(room, "get_undercover_room_state", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
      const currentId = (state.body.data as { current_player_id: string }).current_player_id;
      const completed = await rpc(room, "undercover_complete_turn", { p_room_code: "ABC234", p_player_id: currentId }, "ABC234");
      expect(completed.body.data).toBe(true);
    }
    state = await rpc(room, "get_undercover_room_state", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
    expect((state.body.data as { phase: string }).phase).toBe("expression_complete");

    const voting = await rpc(room, "undercover_begin_vote", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
    expect(voting.body.data).toBe(true);
    const targets = [ids[1], ids[0], ids[0], ids[0]];
    for (let index = 0; index < ids.length; index += 1) {
      const vote = await rpc(room, "undercover_submit_vote", {
        p_room_code: "ABC234", p_player_id: ids[index], p_target_id: targets[index],
      }, "ABC234");
      expect(vote.status).toBe(200);
    }
    const voteState = await rpc(room, "undercover_vote_state", { p_room_code: "ABC234", p_player_id: host.player_id }, "ABC234");
    const voteData = voteState.body.data as { phase: string; vote_count: number; active_count: number };
    expect(["round_complete", "finished"]).toContain(voteData.phase);
    expect(voteData.vote_count).toBe(4);
    expect(voteData.active_count).toBe(3);
  });
});

describe("Fate Wheel Durable Object flow", () => {
  it("configures and spins a shared wheel with a server-selected result", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", { p_game_slug: "fate-wheel", p_display_name: "Host", p_max_players: 30 }, "FATE30");
    const host = created.body.data as { player_id: string };
    const items = ["A","B","C","D","E","F","G","H","I","J"];
    const configured = await rpc(room, "configure_fate_wheel_room", {
      p_room_code: "FATE30", p_player_id: host.player_id, p_mode: "custom", p_items: items,
    }, "FATE30");
    expect(configured.status).toBe(200);
    const spun = await rpc(room, "spin_fate_wheel", { p_room_code: "FATE30", p_player_id: host.player_id }, "FATE30");
    expect(spun.status).toBe(200);
    const result = spun.body.data as { result: string; round: number };
    expect(items).toContain(result.result);
    expect(result.round).toBe(1);
  });

  it("enforces the agreed 30-person and 10-team draw limits", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "create_party_room", { p_game_slug: "fate-wheel", p_display_name: "Host", p_max_players: 30 }, "FATE30");
    const host = created.body.data as { player_id: string };
    const assignments = Array.from({ length: 31 }, (_, index) => ({ name: `P${index + 1}`, team: (index % 2) + 1 }));
    const rejected = await rpc(room, "reset_fate_wheel_room", {
      p_room_code: "FATE30", p_player_id: host.player_id, p_mode: "draw",
      p_items: ["Team A", "Team B"], p_assignments: assignments,
    }, "FATE30");
    expect(rejected.status).toBe(400);
    expect(rejected.body.error?.message).toContain("30 participants");

    const accepted = await rpc(room, "reset_fate_wheel_room", {
      p_room_code: "FATE30", p_player_id: host.player_id, p_mode: "draw",
      p_items: ["Team A", "Team B"], p_assignments: assignments.slice(0, 30),
    }, "FATE30");
    expect(accepted.status).toBe(200);

    const tooManyTeams = await rpc(room, "reset_fate_wheel_room", {
      p_room_code: "FATE30", p_player_id: host.player_id, p_mode: "draw",
      p_items: Array.from({ length: 11 }, (_, index) => `Team ${index + 1}`),
      p_assignments: [{ name: "Host", team: 1 }],
    }, "FATE30");
    expect(tooManyTeams.status).toBe(400);
  });
});

describe("Reaction Test Durable Object flow", () => {
  it("records responses, finalizes missed actions, and advances the question", async () => {
    const room = makeRoomObject();
    const created = await rpc(room, "reaction_test_create_room", { p_display_name: "Host", p_max_players: 4 }, "ABCD2345");
    const host = created.body.data as { player_id: string; room_code: string };
    expect(host.room_code).toBe("ABCD2345");
    const joined = await rpc(room, "reaction_test_join_room", { p_room_code: "ABCD2345", p_display_name: "Guest" }, "ABCD2345");
    const guest = joined.body.data as { player_id: string };

    const started = await rpc(room, "reaction_test_start_signal", {
      p_room_code: "ABCD2345", p_player_id: host.player_id, p_mode_index: 0, p_question_index: 0,
      p_signal_index: 0, p_signal: { label: "紅色", color: "#e64b4b", expected_action: "拍手" }, p_duration_ms: 400,
    }, "ABCD2345");
    expect(started.status).toBe(200);

    const response = await rpc(room, "reaction_test_submit_response", {
      p_room_code: "ABCD2345", p_player_id: host.player_id, p_action: "拍手",
    }, "ABCD2345");
    expect((response.body.data as { is_correct: boolean }).is_correct).toBe(true);

    await new Promise(resolve => setTimeout(resolve, 430));
    const finalized = await rpc(room, "reaction_test_finalize_signal", {
      p_room_code: "ABCD2345", p_player_id: host.player_id,
    }, "ABCD2345");
    expect((finalized.body.data as { missed_count: number }).missed_count).toBe(1);

    const guestState = await rpc(room, "reaction_test_get_state", {
      p_room_code: "ABCD2345", p_player_id: guest.player_id,
    }, "ABCD2345");
    const guestData = guestState.body.data as { my_response: { is_correct: boolean; reaction_ms: number | null } | null };
    expect(guestData.my_response?.is_correct).toBe(false);
    expect(guestData.my_response?.reaction_ms).toBeNull();

    const finished = await rpc(room, "reaction_test_finish_question", {
      p_room_code: "ABCD2345", p_player_id: host.player_id,
      p_next_mode_index: 0, p_next_question_index: 1, p_is_final: false,
    }, "ABCD2345");
    expect((finished.body.data as { completed_question_index: number }).completed_question_index).toBe(0);
  });
});
