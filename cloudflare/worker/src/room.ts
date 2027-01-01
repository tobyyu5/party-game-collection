import { UNDERCOVER_WORD_PAIRS } from "./undercover-word-pairs";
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
  undercover_assignments: Record<string, { role: "civilian" | "undercover" | "blank"; secret_word: string | null }>;
  undercover_ready: string[];
  undercover_votes: Record<string, Record<string, string>>;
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
      case "configure_undercover_room":
        return this.configureUndercoverRoom(args);
      case "start_undercover_game":
        return this.startUndercoverGame(args);
      case "get_undercover_room_state":
        return this.getUndercoverRoomState(args);
      case "undercover_confirm_role":
        return this.undercoverConfirmRole(args);
      case "undercover_complete_turn":
        return this.undercoverCompleteTurn(args);
      case "undercover_begin_vote":
        return this.undercoverBeginVote(args);
      case "undercover_submit_vote":
        return this.undercoverSubmitVote(args);
      case "undercover_vote_state":
        return this.undercoverVoteState(args);
      case "undercover_game_result":
        return this.undercoverGameResult(args);
      case "undercover_start_next_round":
        return this.undercoverStartNextRound(args);
      case "get_fate_wheel_room_state":
        return this.getFateWheelRoomState(args);
      case "configure_fate_wheel_room":
        return this.configureFateWheelRoom(args);
      case "reset_fate_wheel_room":
        return this.resetFateWheelRoom(args);
      case "spin_fate_wheel":
        return this.spinFateWheel(args);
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
      undercover_assignments: {},
      undercover_ready: [],
      undercover_votes: {},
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


  private configureUndercoverRoom(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host of this Undercover room can configure the game.");
    if (room.room.status !== "lobby") throw new Error("The game has already started.");
    const mode = text(args.p_mode);
    const civilians = Number(args.p_civilians);
    const undercover = Number(args.p_undercover);
    const blank = Number(args.p_blank);
    if (mode !== "classic" && mode !== "action") throw new Error("Choose Classic or Action mode.");
    if (![civilians, undercover, blank].every(Number.isInteger) || civilians < 1 || undercover < 0 || blank < 0) {
      throw new Error("At least one civilian is required; other role counts cannot be negative.");
    }
    if (civilians + undercover + blank !== room.players.length) throw new Error("Role counts must equal the current player count.");
    room.session.state = { mode, civilians, undercover, blank };
    room.session.phase = "setup";
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }

  private startUndercoverGame(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host of this Undercover room can start the game.");
    if (room.room.status !== "lobby") throw new Error("The game has already started.");
    const count = room.players.length;
    if (count < 4 || count > 12) throw new Error("Undercover requires 4 to 12 players.");
    const state = room.session.state;
    const civilians = Number(state.civilians ?? 0);
    const undercover = Number(state.undercover ?? -1);
    const blank = Number(state.blank ?? -1);
    if (civilians < 1 || undercover < 0 || blank < 0 || civilians + undercover + blank !== count) {
      throw new Error("Please save a valid role configuration before starting.");
    }
    const mode = text(state.mode) || "classic";
    const pairs = UNDERCOVER_WORD_PAIRS.filter(pair => pair.mode === mode);
    if (!pairs.length) throw new Error("No word pairs are configured for this mode.");
    const pair = pairs[Math.floor(Math.random() * pairs.length)];
    const shuffled = [...room.players];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    room.undercover_assignments = {};
    room.undercover_ready = [];
    room.undercover_votes = {};
    shuffled.forEach((player, index) => {
      let role: "civilian" | "undercover" | "blank";
      let secretWord: string | null;
      if (index < civilians) { role = "civilian"; secretWord = pair.word_a; }
      else if (index < civilians + undercover) { role = "undercover"; secretWord = pair.word_b; }
      else { role = "blank"; secretWord = null; }
      room.undercover_assignments[player.id] = { role, secret_word: secretWord };
    });
    room.room.status = "playing";
    room.session.phase = "reveal";
    room.session.round_number = 1;
    room.session.state = { ...state, current_player_ids: shuffled.map(player => player.id), current_turn_index: 0 };
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }

  private getUndercoverRoomState(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "undercover");
    const playerId = text(args.p_player_id);
    const assignment = room.undercover_assignments[playerId];
    const state = room.session.state;
    const order = Array.isArray(state.current_player_ids) ? state.current_player_ids.map(String) : [];
    const turnIndex = Number(state.current_turn_index ?? 0);
    const currentId = room.session.phase === "expression" ? order[turnIndex] ?? null : null;
    const currentPlayer = currentId ? this.findPlayer(currentId) : undefined;
    const eliminated = Array.isArray(state.eliminated_ids) ? state.eliminated_ids.map(String) : [];
    return {
      room_code: room.room.code,
      status: room.room.status,
      phase: room.session.phase,
      round_number: room.session.round_number,
      players: room.players.map(player => ({
        id: player.id, name: player.name, is_host: player.is_host, is_ready: room.undercover_ready.includes(player.id),
      })),
      is_host: this.findPlayer(playerId)!.is_host,
      player_id: playerId,
      max_players: room.room.max_players,
      mode: text(state.mode) || "classic",
      civilians: Number(state.civilians ?? 0),
      undercover: Number(state.undercover ?? 0),
      blank: Number(state.blank ?? 0),
      ready_count: room.undercover_ready.length,
      my_ready: room.undercover_ready.includes(playerId),
      my_role: assignment?.role ?? null,
      my_word: assignment?.secret_word ?? null,
      current_player_id: currentId,
      current_player_name: currentPlayer?.name ?? null,
      turn_index: turnIndex,
      turn_total: order.length,
      eliminated_ids: eliminated,
    };
  }

  private undercoverConfirmRole(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    const playerId = text(args.p_player_id);
    if (!room.undercover_assignments[playerId]) throw new Error("Your role has not been assigned.");
    if (!room.undercover_ready.includes(playerId)) room.undercover_ready.push(playerId);
    if (room.undercover_ready.length === room.players.length && room.session.phase === "reveal") {
      room.session.phase = "expression";
      room.session.revision += 1;
      room.session.updated_at = nowIso();
    }
    return true;
  }

  private undercoverCompleteTurn(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    if (room.room.status !== "playing" || room.session.phase !== "expression") throw new Error("The expression phase is not active.");
    const playerId = text(args.p_player_id);
    const order = Array.isArray(room.session.state.current_player_ids) ? room.session.state.current_player_ids.map(String) : [];
    const index = Number(room.session.state.current_turn_index ?? 0);
    if (order[index] !== playerId) throw new Error("It is not your turn yet.");
    const next = index + 1;
    room.session.state.current_turn_index = next;
    room.session.phase = next >= order.length ? "expression_complete" : "expression";
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }

  private undercoverBeginVote(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can open voting.");
    if (room.room.status !== "playing" || room.session.phase !== "expression_complete") {
      throw new Error("All expression turns must finish before voting.");
    }
    const eliminated = Array.isArray(room.session.state.eliminated_ids) ? room.session.state.eliminated_ids.map(String) : [];
    const active = room.players.filter(player => !eliminated.includes(player.id)).length;
    if (active < 2) throw new Error("At least two active players are required to vote.");
    room.session.phase = "vote";
    room.session.state.vote_stage = 1;
    room.session.state.tied_candidate_ids = [];
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }

  private undercoverSubmitVote(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    if (room.room.status !== "playing" || !["vote", "tie_vote"].includes(room.session.phase)) throw new Error("Voting is not active.");
    const voterId = text(args.p_player_id);
    const targetId = text(args.p_target_id);
    if (!this.findPlayer(targetId)) throw new Error("Player access denied.");
    const state = room.session.state;
    const eliminated = Array.isArray(state.eliminated_ids) ? state.eliminated_ids.map(String) : [];
    const tied = Array.isArray(state.tied_candidate_ids) ? state.tied_candidate_ids.map(String) : [];
    const stage = room.session.phase === "tie_vote" ? 2 : 1;
    if (eliminated.includes(voterId)) throw new Error("Eliminated players cannot vote.");
    if (eliminated.includes(targetId)) throw new Error("That player has already been eliminated.");
    if (voterId === targetId) throw new Error("You cannot vote for yourself.");
    if (room.session.phase === "tie_vote" && !tied.includes(targetId)) throw new Error("You can only vote for a tied candidate.");
    const voteKey = String(room.session.round_number) + ":" + String(stage);
    const votes = room.undercover_votes[voteKey] ?? {};
    votes[voterId] = targetId;
    room.undercover_votes[voteKey] = votes;
    const activePlayers = room.players.filter(player => !eliminated.includes(player.id));
    if (Object.keys(votes).length < activePlayers.length) return true;

    const tally = new Map<string, number>();
    for (const votedFor of Object.values(votes)) tally.set(votedFor, (tally.get(votedFor) ?? 0) + 1);
    const top = Math.max(0, ...tally.values());
    const winners = [...tally.entries()].filter(([, votesFor]) => votesFor === top).map(([id]) => id);
    if (winners.length > 1 && stage === 1) {
      room.session.phase = "tie_vote";
      room.session.state.vote_stage = 2;
      room.session.state.tied_candidate_ids = winners;
      room.session.state.last_vote_result = { status: "tie", candidate_ids: winners };
    } else {
      const nextEliminated = [...eliminated];
      if (winners.length === 1) nextEliminated.push(winners[0]);
      room.session.state.eliminated_ids = nextEliminated;
      const remaining = room.players.filter(player => !nextEliminated.includes(player.id));
      const civiliansLeft = remaining.filter(player => room.undercover_assignments[player.id]?.role === "civilian").length;
      const undercoverLeft = remaining.filter(player => room.undercover_assignments[player.id]?.role === "undercover").length;
      const voteResult = winners.length === 1
        ? { status: "eliminated", player_id: winners[0] }
        : { status: "no_elimination", reason: "second_tie" };
      if (undercoverLeft === 0) {
        room.session.phase = "finished";
        room.session.state.game_result = { winner: "civilian", reason: "所有臥底都已被淘汰，平民陣營獲勝。", civilians_remaining: civiliansLeft, undercover_remaining: undercoverLeft };
        room.room.status = "finished";
      } else if (undercoverLeft >= civiliansLeft) {
        room.session.phase = "finished";
        room.session.state.game_result = { winner: "undercover", reason: "剩餘臥底人數已達到或超過平民，臥底陣營獲勝。", civilians_remaining: civiliansLeft, undercover_remaining: undercoverLeft };
        room.room.status = "finished";
      } else {
        room.session.phase = "round_complete";
      }
      room.session.state.last_vote_result = voteResult;
    }
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }

  private undercoverVoteState(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "undercover");
    const playerId = text(args.p_player_id);
    const state = room.session.state;
    const eliminated = Array.isArray(state.eliminated_ids) ? state.eliminated_ids.map(String) : [];
    const tied = Array.isArray(state.tied_candidate_ids) ? state.tied_candidate_ids.map(String) : [];
    const stage = Number(state.vote_stage ?? 1);
    const votes = room.undercover_votes[String(room.session.round_number) + ":" + String(stage)] ?? {};
    const activePlayers = room.players.filter(player => !eliminated.includes(player.id));
    return {
      phase: room.session.phase,
      vote_stage: stage,
      my_vote: votes[playerId] ?? null,
      vote_count: Object.keys(votes).length,
      active_count: activePlayers.length,
      players: activePlayers.map(player => ({ id: player.id, name: player.name, eligible: room.session.phase !== "tie_vote" || tied.includes(player.id) })),
      tied_candidate_ids: tied,
      eliminated_ids: eliminated,
      result: state.last_vote_result ?? null,
    };
  }

  private undercoverGameResult(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "undercover");
    if (room.session.phase !== "finished") throw new Error("The game has not finished.");
    return objectValue(room.session.state.game_result);
  }

  private undercoverStartNextRound(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "undercover");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can start the next round.");
    if (room.room.status !== "playing" || room.session.phase !== "round_complete") throw new Error("The current round is not complete.");
    const eliminated = Array.isArray(room.session.state.eliminated_ids) ? room.session.state.eliminated_ids.map(String) : [];
    const active = room.players.filter(player => !eliminated.includes(player.id));
    if (active.length < 2) throw new Error("Not enough active players remain.");
    for (let i = active.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [active[i], active[j]] = [active[j], active[i]];
    }
    room.session.phase = "expression";
    room.session.round_number += 1;
    room.session.state.current_player_ids = active.map(player => player.id);
    room.session.state.current_turn_index = 0;
    room.session.state.vote_stage = 1;
    room.session.state.tied_candidate_ids = [];
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return true;
  }


  private getFateWheelRoomState(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "fate-wheel");
    const playerId = text(args.p_player_id);
    const me = this.findPlayer(playerId)!;
    return {
      room_code: room.room.code,
      status: room.room.status,
      is_host: me.is_host,
      player_id: playerId,
      players: room.players.map(player => ({ id: player.id, name: player.name, is_host: player.is_host })),
      max_players: room.room.max_players,
      phase: room.session.phase,
      state: structuredClone(room.session.state),
      revision: room.session.revision,
    };
  }

  private configureFateWheelRoom(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "fate-wheel");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can configure the wheel.");
    if (room.room.status !== "lobby") throw new Error("The game has already started.");
    const mode = text(args.p_mode);
    const items = Array.isArray(args.p_items) ? args.p_items.map(text) : null;
    if ((mode !== "system" && mode !== "custom") || !items) throw new Error("Invalid wheel configuration.");
    if (items.length < 5 || items.length > 20) throw new Error("The wheel needs 5 to 20 options.");
    if (items.some(item => item.length < 1 || item.length > 40)) throw new Error("Each option must contain 1 to 40 characters.");
    room.session.phase = "setup";
    room.session.state = { mode, items, result: null, round: 0 };
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    return { ok: true, mode, count: items.length };
  }

  private resetFateWheelRoom(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "fate-wheel");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can restart the wheel.");
    const mode = text(args.p_mode);
    const items = Array.isArray(args.p_items) ? args.p_items.map(text) : null;
    const assignments = Array.isArray(args.p_assignments) ? args.p_assignments : [];
    if (!items) throw new Error("Invalid wheel configuration.");
    if (!["adventure", "truth", "custom", "draw"].includes(mode)) throw new Error("Invalid wheel mode.");
    if (mode === "draw") {
      if (items.length < 2 || items.length > 12) throw new Error("Choose 2 to 12 teams.");
      if (assignments.length < 1) throw new Error("No player assignments provided.");
      for (const item of assignments) {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid player assignment.");
        const assignment = item as JsonObject;
        if (typeof assignment.name !== "string" || !Number.isInteger(Number(assignment.team)) || Number(assignment.team) < 1 || Number(assignment.team) > items.length) {
          throw new Error("Invalid player assignment.");
        }
      }
    } else {
      if (items.length !== 10) throw new Error("The wheel needs exactly 10 options.");
      if (items.some(item => item.length < 1 || item.length > 40)) throw new Error("Each option must contain 1 to 40 characters.");
    }
    room.session.phase = mode === "draw" ? "result" : "setup";
    room.session.state = { mode, items, result: mode === "draw" ? "分組完成" : null, round: 0, assignments };
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    room.room.status = mode === "draw" ? "playing" : "lobby";
    return { ok: true, mode, count: items.length };
  }

  private spinFateWheel(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "fate-wheel");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the host can spin the wheel.");
    const items = Array.isArray(room.session.state.items) ? room.session.state.items.map(text) : [];
    if (room.session.state.mode === "draw") throw new Error("Team draw is already complete.");
    if (items.length !== 10) throw new Error("Configure the wheel before spinning.");
    const index = Math.floor(Math.random() * items.length);
    const result = items[index];
    const round = Number(room.session.state.round ?? 0) + 1;
    room.session.phase = "result";
    room.session.state = { ...room.session.state, result, round, result_index: index };
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    room.room.status = "playing";
    return { result, round, revision: room.session.revision };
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
