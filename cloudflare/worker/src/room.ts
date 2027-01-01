type JsonObject = Record<string, unknown>;
type RoomPlayer = {
  id: string;
  name: string;
  is_host: boolean;
  is_connected: boolean;
  joined_at: string;
  last_seen_at: string;
};
type GameSession = {
  id: string;
  phase: string;
  round_number: number;
  state: JsonObject;
  revision: number;
  updated_at: string;
};
type RoomState = {
  room: {
    id: string;
    code: string;
    game_slug: string;
    status: "lobby" | "playing" | "finished" | "ended";
    max_players: number;
    host_player_id: string;
    created_at: string;
    expires_at: string;
  };
  players: RoomPlayer[];
  session: GameSession;
  private_states: Record<string, JsonObject>;
};

const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
const PRESENCE_TIMEOUT_MS = 45_000;

function objectValue(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function fail(message: string, status = 400): Response {
  return Response.json({ data: null, error: { message } }, { status });
}
function success(data: unknown): Response {
  return Response.json({ data, error: null });
}
function nowIso(): string {
  return new Date().toISOString();
}
import { validateDisplayName, validateRoomCapacity, nextQuestionIndex } from "./validation";

function validName(value: unknown): string {
  return validateDisplayName(value);
}
function countKeys(value: unknown): number {
  return Object.keys(objectValue(value)).length;
}

export class RoomDurableObject {
  private room: RoomState | null = null;

  constructor(private readonly ctx: DurableObjectState, private readonly env: unknown) {
    void this.ctx.blockConcurrencyWhile(async () => {
      this.room = await this.ctx.storage.get<RoomState>("room") ?? null;
      if (this.room && this.room.room.expires_at) {
        const remaining = new Date(this.room.room.expires_at).getTime() - Date.now();
        if (remaining > 0) await this.ctx.storage.setAlarm(Date.now() + remaining);
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/rpc" && request.method === "POST") {
      let payload: { name?: unknown; args?: unknown; roomCode?: unknown };
      try { payload = await request.json() as typeof payload; }
      catch { return fail("Invalid JSON request.", 400); }
      if (typeof payload.name !== "string") return fail("RPC name is required.", 400);
      try {
        const before = this.room ? JSON.stringify(this.room) : null;
        const data = await this.dispatch(payload.name, objectValue(payload.args), text(payload.roomCode));
        const after = this.room ? JSON.stringify(this.room) : null;
        if (after !== before) await this.persistAndBroadcast();
        return success(data);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Room operation failed.";
        const status = message === "Room code already exists." ? 409 : 400;
        return fail(message, status);
      }
    }
    if (url.pathname === "/ws" && request.headers.get("Upgrade") === "websocket") {
      const playerId = url.searchParams.get("player_id") ?? "";
      if (!this.room || !this.isActive() || !this.findPlayer(playerId)) return fail("Player access denied.", 403);
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId });
      server.send(JSON.stringify({ type: "snapshot", data: this.snapshotFor(playerId) }));
      return new Response(null, { status: 101, webSocket: client });
    }
    return fail("Not found.", 404);
  }

  async webSocketMessage(_socket: WebSocket, _message: string | ArrayBuffer): Promise<void> {
    // Clients cannot mutate room state through raw WebSocket messages. All writes use validated RPCs.
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    try {
      const attachment = socket.deserializeAttachment() as { playerId?: string } | null;
      if (attachment?.playerId) {
        const player = this.findPlayer(attachment.playerId);
        if (player) {
          player.last_seen_at = nowIso();
          await this.save();
        }
      }
    } catch {
      // A closed or malformed socket must not corrupt the room record.
    }
  }

  async alarm(): Promise<void> {
    if (!this.room) return;
    this.room.room.status = "ended";
    this.broadcast({ type: "room_ended", reason: "expired" });
    this.room = null;
    await this.ctx.storage.deleteAll();
  }

  private async dispatch(name: string, args: JsonObject, roomCode: string): Promise<unknown> {
    if (name === "create_party_room" || name === "reaction_test_create_room") return this.createRoom(name, args, roomCode);
    if (!this.room || !this.isActive()) throw new Error("Room not found or expired.");
    if (this.room.room.code !== roomCode) throw new Error("Room not found or expired.");

    switch (name) {
      case "join_party_room":
      case "reaction_test_join_room":
        return this.joinRoom(args);
      case "get_party_game_session":
        return this.getPartyGameSession(args);
      case "get_party_room_state":
        return this.getPartyRoomState(args);
      case "touch_party_game_player":
        return this.touchPlayer(args);
      case "leave_party_game_room":
        return this.leaveRoom(args);
      case "save_party_game_session":
        return this.saveSession(args);
      case "set_party_game_private_states":
        return this.setPrivateStates(args);
      case "start_party_game":
        return this.startPartyGame(args);
      case "reveal_party_results":
        return this.revealPartyResults(args);
      case "submit_party_vote":
        return this.submitPartyVote(args);
      case "next_party_question":
        return this.nextPartyQuestion(args);
      case "set_most_likely_deck":
        return this.setMostLikelyDeck(args);
      default:
        throw new Error("This game operation has not been migrated yet: " + name);
    }
  }

  private createRoom(name: string, args: JsonObject, roomCode: string): unknown {
    if (this.room) throw new Error("Room code already exists.");
    const displayName = validName(args.p_display_name);
    const gameSlug = name === "reaction_test_create_room" ? "reaction-test" : text(args.p_game_slug);
    if (!gameSlug) throw new Error("Game is required.");
    const maxPlayers = validateRoomCapacity(args.p_max_players, name === "reaction_test_create_room" ? 20 : 12);
    const createdAt = nowIso();
    const playerId = crypto.randomUUID();
    const roomId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + ROOM_TTL_MS).toISOString();
    const player: RoomPlayer = { id: playerId, name: displayName, is_host: true, is_connected: true, joined_at: createdAt, last_seen_at: createdAt };
    this.room = {
      room: { id: roomId, code: roomCode, game_slug: gameSlug, status: "lobby", max_players: maxPlayers, host_player_id: playerId, created_at: createdAt, expires_at: expiresAt },
      players: [player],
      session: { id: crypto.randomUUID(), phase: "setup", round_number: 0, state: { question_index: 0, votes: {} }, revision: 0, updated_at: createdAt },
      private_states: {},
    };
    void this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    if (name === "reaction_test_create_room") {
      return { room_code: roomCode, room_id: roomId, player_id: playerId, is_host: true, status: "lobby", max_players: maxPlayers, players: [{ id: playerId, name: displayName, is_host: true, total_errors: 0 }] };
    }
    return { room_id: roomId, room_code: roomCode, player_id: playerId, game_slug: gameSlug, max_players: maxPlayers };
  }

  private joinRoom(args: JsonObject): unknown {
    const room = this.requireRoom();
    const displayName = validName(args.p_display_name);
    if (room.room.status !== "lobby") throw new Error("Room not found or no longer accepting players.");
    if (room.players.length >= room.room.max_players) throw new Error("This room is full.");
    if (room.players.some(player => player.name.toLocaleLowerCase() === displayName.toLocaleLowerCase())) {
      throw new Error("That display name is already taken in this room.");
    }
    const playerId = crypto.randomUUID();
    const joinedAt = nowIso();
    room.players.push({ id: playerId, name: displayName, is_host: false, is_connected: true, joined_at: joinedAt, last_seen_at: joinedAt });
    return { room_id: room.room.id, room_code: room.room.code, player_id: playerId, game_slug: room.room.game_slug };
  }

  private getPartyGameSession(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    this.refreshPresence(room);
    const playerId = text(args.p_player_id);
    const privateState = room.private_states[playerId] ?? {};
    const phase = room.session.phase;
    const gameSlug = room.room.game_slug;
    const revealAll = ["result", "finish", "finished", "leaderboard"].includes(phase)
      || (["broken-telephone", "know-me"].includes(gameSlug) && phase === "reveal")
      || (gameSlug === "whodunit" && phase === "runoff");
    let privateStates: Record<string, JsonObject> = {};
    if (gameSlug === "whodunit" && phase === "runoff") {
      for (const [id, state] of Object.entries(room.private_states)) {
        const picked: JsonObject = {};
        if (state.vote !== undefined) picked.vote = state.vote;
        if (state.runoffVote !== undefined) picked.runoffVote = state.runoffVote;
        privateStates[id] = picked;
      }
    } else if (revealAll) {
      privateStates = structuredClone(room.private_states);
    } else {
      privateStates[playerId] = structuredClone(privateState);
    }
    let state = structuredClone(room.session.state);
    if (gameSlug === "broken-telephone" && ["handoff", "turn"].includes(phase)) {
      const index = room.players.findIndex(player => player.id === playerId);
      if (index !== Number(state.turn ?? -1)) {
        const safe = { ...state };
        delete safe.lastStep;
        state = safe;
      }
    }
    return {
      room: { id: room.room.id, code: room.room.code, game_slug: gameSlug, status: room.room.status, max_players: room.room.max_players },
      players: room.players.map(player => ({ ...player })),
      session: { ...room.session, state },
      private_state: structuredClone(privateState),
      private_states: privateStates,
    };
  }

  private getPartyRoomState(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id);
    const state = room.session.phase === "result"
      ? structuredClone(room.session.state)
      : {
          question_index: Number(room.session.state.question_index ?? 0),
          vote_count: countKeys(room.session.state.votes),
          question_deck: text(room.session.state.question_deck) || "light",
        };
    const me = this.findPlayer(text(args.p_player_id))!;
    return {
      room_code: room.room.code,
      status: room.room.status,
      phase: room.session.phase,
      round_number: room.session.round_number,
      state,
      players: room.players.map(player => ({ id: player.id, name: player.name, is_host: player.is_host })),
      is_host: me.is_host,
      player_id: me.id,
      max_players: room.room.max_players,
    };
  }

  private touchPlayer(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const player = this.findPlayer(text(args.p_player_id))!;
    player.last_seen_at = nowIso();
    player.is_connected = true;
    return true;
  }

  private leaveRoom(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const playerId = text(args.p_player_id);
    if (room.room.host_player_id === playerId) {
      this.broadcast({ type: "room_ended", reason: "host_left" });
      room.room.status = "ended";
      this.room = null;
      void this.ctx.storage.delete("room");
      return true;
    }
    const player = this.findPlayer(playerId)!;
    player.is_connected = false;
    player.last_seen_at = nowIso();
    return true;
  }

  private saveSession(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const playerId = text(args.p_player_id);
    const me = this.findPlayer(playerId)!;
    const expectedRevision = Number(args.p_expected_revision);
    const phase = text(args.p_phase);
    const roundNumber = Number(args.p_round_number);
    const state = objectValue(args.p_state);
    const privateState = objectValue(args.p_private_state);
    if (!phase || !Number.isInteger(roundNumber) || roundNumber < 1 || args.p_state === null || !args.p_state || args.p_private_state === null) {
      throw new Error("Invalid game session payload.");
    }
    if (room.session.revision !== expectedRevision) throw new Error("Game state changed. Refresh and try again.");
    if (["setup", "finish", "finished", "leaderboard"].includes(phase) && !me.is_host) throw new Error("Only the room host can reset or finish the game.");
    if (!me.is_host && ["reveal", "result", "finish", "finished", "leaderboard"].includes(phase)) {
      this.assertPlayerRevealAllowed(room, playerId, phase, state, privateState);
    }
    room.session = {
      ...room.session,
      phase,
      round_number: roundNumber,
      state: structuredClone(state),
      revision: room.session.revision + 1,
      updated_at: nowIso(),
    };
    room.private_states[playerId] = structuredClone(privateState);
    room.room.status = phase === "finished" ? "finished" : phase === "setup" ? "lobby" : "playing";
    return { revision: room.session.revision, phase };
  }

  private assertPlayerRevealAllowed(room: RoomState, playerId: string, phase: string, state: JsonObject, privateState: JsonObject): void {
    const slug = room.room.game_slug;
    const all = room.players.every(player => {
      const own = player.id === playerId ? privateState : room.private_states[player.id] ?? {};
      if (phase === "reveal" && slug === "broken-telephone") return own.step !== undefined;
      if (phase === "reveal" && slug === "know-me") return own.answer !== undefined || own.guess !== undefined;
      if (phase === "result" && slug === "ranking-chaos") {
        const index = String(state.index ?? "");
        return objectValue(own.answers)[index] !== undefined;
      }
      if (phase === "result" && slug === "whodunit") {
        const candidates = Array.isArray(state.runoffCandidates) ? state.runoffCandidates.map(Number) : [];
        if (candidates.length === 0) return own.vote !== undefined;
        const index = room.players.findIndex(item => item.id === player.id);
        return candidates.includes(index) || own.runoffVote !== undefined;
      }
      return false;
    });
    if (!all) throw new Error("Cannot reveal before every player has submitted the required response.");
  }

  private setPrivateStates(args: JsonObject): number {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the room host can initialize private player states.");
    const states = objectValue(args.p_private_states);
    const entries = Object.entries(states);
    for (const [playerId, value] of entries) {
      if (!this.findPlayer(playerId)) throw new Error("Private state target is not a member of this room.");
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Each private player state must be an object.");
    }
    for (const [playerId, value] of entries) room.private_states[playerId] = structuredClone(value as JsonObject);
    return entries.length;
  }

  private startPartyGame(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id);
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can start the game.");
    if (room.players.length < 2) throw new Error("At least 2 players are required.");
    const deck = text(room.session.state.question_deck) || "light";
    room.room.status = "playing";
    room.session = { ...room.session, phase: "vote", state: { question_index: 0, votes: {}, question_deck: deck }, updated_at: nowIso() };
    return true;
  }

  private revealPartyResults(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id);
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host || room.room.status !== "playing") throw new Error("Only the host can reveal results.");
    if (room.session.phase === "vote") {
      room.session.phase = "result";
      room.session.updated_at = nowIso();
    }
    return true;
  }

  private submitPartyVote(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id);
    if (room.room.status !== "playing") throw new Error("Game is not active.");
    if (!this.findPlayer(text(args.p_target_player_id))) throw new Error("Player access denied.");
    if (room.session.phase !== "vote") throw new Error("Voting is closed.");
    const votes = objectValue(room.session.state.votes);
    const playerId = text(args.p_player_id);
    if (votes[playerId] !== undefined) throw new Error("You have already voted.");
    room.session.state.votes = { ...votes, [playerId]: text(args.p_target_player_id) };
    room.session.updated_at = nowIso();
    return true;
  }

  private nextPartyQuestion(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id);
    const me = this.findPlayer(text(args.p_player_id))!;
    const total = Number(args.p_total_questions);
    if (!me.is_host || room.room.status !== "playing") throw new Error("Only the host can advance the game.");
    if (!Number.isInteger(total) || total < 1 || total > 500) throw new Error("Question count is invalid.");
    room.session.round_number += 1;
    room.session.phase = "vote";
    room.session.state = {
      question_index: nextQuestionIndex(Number(room.session.state.question_index ?? 0), total),
      votes: {},
      question_deck: text(room.session.state.question_deck) || "light",
    };
    room.session.updated_at = nowIso();
    return true;
  }

  private setMostLikelyDeck(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id);
    const me = this.findPlayer(text(args.p_player_id))!;
    const deck = text(args.p_deck_id);
    if (!me.is_host) throw new Error("Only the host can choose the question deck.");
    if (room.room.status !== "lobby") throw new Error("The question deck can only be changed before the game starts.");
    if (deck !== "light" && deck !== "spicy") throw new Error("Invalid question deck.");
    room.session.state.question_deck = deck;
    room.session.updated_at = nowIso();
    return true;
  }

  private snapshotFor(playerId: string): unknown {
    const room = this.requireMember(playerId);
    return this.getPartyGameSession({ p_player_id: playerId, p_game_slug: room.room.game_slug });
  }
  private refreshPresence(room: RoomState): void {
    const cutoff = Date.now() - PRESENCE_TIMEOUT_MS;
    for (const player of room.players) {
      if (new Date(player.last_seen_at).getTime() < cutoff) player.is_connected = false;
    }
  }
  private findPlayer(playerId: string): RoomPlayer | undefined {
    return this.room?.players.find(player => player.id === playerId);
  }
  private requireRoom(): RoomState {
    if (!this.room || !this.isActive()) throw new Error("Room not found or expired.");
    return this.room;
  }
  private requireMember(playerIdValue: unknown, gameSlug?: string): RoomState {
    const room = this.requireRoom();
    const playerId = text(playerIdValue);
    if (!playerId || !this.findPlayer(playerId)) throw new Error("Player access denied.");
    if (gameSlug && room.room.game_slug !== gameSlug) throw new Error("Room not found or player is not a member.");
    return room;
  }
  private isActive(): boolean {
    return Boolean(this.room && this.room.room.status !== "ended" && new Date(this.room.room.expires_at).getTime() > Date.now());
  }
  private async persistAndBroadcast(): Promise<void> {
    if (!this.room) return;
    await this.save();
    this.broadcast({ type: "room_update", revision: this.room.session.revision });
  }
  private async save(): Promise<void> {
    if (this.room) await this.ctx.storage.put("room", this.room);
  }
  private broadcast(message: unknown): void {
    const payload = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(payload); } catch { /* closed socket */ }
    }
  }
}
