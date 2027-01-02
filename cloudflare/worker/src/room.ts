import { DurableObject } from "cloudflare:workers";
import { UNDERCOVER_WORD_PAIRS } from "./undercover-word-pairs";
type JsonObject = Record<string, unknown>;
type RoomPlayer = {
  id: string;
  name: string;
  is_host: boolean;
  is_connected: boolean;
  joined_at: string;
  last_seen_at: string;
  total_errors?: number;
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
  host_offline_expires_at?: string | null;
  reaction: {
    mode_index: number;
    question_index: number;
    signal_index: number;
    signal: JsonObject;
    signal_started_at: string | null;
    signal_deadline_at: string | null;
    signal_finalized_at: string | null;
    responses: Record<string, Record<string, { is_correct: boolean; reaction_ms: number | null; action: string | null }>>;
  };
};

const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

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

function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1) throw new Error("Random range is invalid.");
  const range = 0x1_0000_0000;
  const limit = range - (range % maxExclusive);
  const sample = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(sample);
    value = sample[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function secureShuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

interface RoomEnv {
  APP_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
}

export class RoomDurableObject extends DurableObject<RoomEnv> {
  private room: RoomState | null = null;
  private readonly ready: Promise<void>;
  private queue: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.ready = this.ctx.blockConcurrencyWhile(async () => {
      this.room = await this.ctx.storage.get<RoomState>("room") ?? null;
      if (this.room && this.room.room.expires_at) {
        const remaining = new Date(this.room.room.expires_at).getTime() - Date.now();
        if (remaining > 0) await this.ctx.storage.setAlarm(Date.now() + remaining);
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    await this.ready;
    const url = new URL(request.url);
    if (url.pathname === "/rpc" && request.method === "POST") {
      let payload: { name?: unknown; args?: unknown; roomCode?: unknown };
      try { payload = await request.json() as typeof payload; }
      catch { return fail("Invalid JSON request.", 400); }
      if (typeof payload.name !== "string") return fail("RPC name is required.", 400);
      return this.withLock(async () => {
        try {
          const before = this.room ? JSON.stringify(this.room) : null;
          const data = await this.dispatch(payload.name as string, objectValue(payload.args), text(payload.roomCode));
          const after = this.room ? JSON.stringify(this.room) : null;
          if (after !== before) await this.persistAndBroadcast();
          return success(data);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Room operation failed.";
          const status = message === "Room code already exists." ? 409 : 400;
          return fail(message, status);
        }
      });
    }
    if (url.pathname === "/ws" && request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: null });
      return new Response(null, { status: 101, webSocket: client });
    }
    return fail("Not found.", 404);
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    await this.ready;
    await this.withLock(async () => {
      const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
      if (!attachment?.playerId) {
        try {
          const payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message)) as { type?: string; player_id?: string };
          const playerId = text(payload.player_id);
          if (payload.type !== "auth" || !this.room || !this.isActive() || !this.findPlayer(playerId)) {
            socket.close(1008, "Player access denied.");
            return;
          }
          const player = this.findPlayer(playerId)!;
          player.is_connected = true;
          player.last_seen_at = nowIso();
          if (player.is_host && this.room.host_offline_expires_at) {
            this.room.host_offline_expires_at = null;
            await this.ctx.storage.setAlarm(new Date(this.room.room.expires_at).getTime());
          }
          await this.persistAndBroadcast();
          socket.serializeAttachment({ playerId });
          socket.send(JSON.stringify({ type: "snapshot", data: this.snapshotFor(playerId) }));
        } catch {
          socket.close(1008, "Invalid authentication message.");
        }
        return;
      }
      // Clients cannot mutate room state through raw WebSocket messages. All writes use validated RPCs.
    });
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    await this.ready;
    await this.withLock(async () => {
      try {
        const attachment = socket.deserializeAttachment() as { playerId?: string } | null;
        if (attachment?.playerId) {
          const player = this.findPlayer(attachment.playerId);
          if (player) {
            player.is_connected = false;
            player.last_seen_at = nowIso();
            if (player.is_host) {
              this.room!.host_offline_expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();
              await this.ctx.storage.setAlarm(Date.now() + 10 * 60 * 1000);
            }
            this.broadcastEvent("lobby_update", { players_changed: true });
            await this.persistAndBroadcast();
          }
        }
      } catch {
        // A closed or malformed socket must not corrupt the room record.
      }
    });
  }

  async alarm(): Promise<void> {
    await this.ready;
    await this.withLock(async () => {
      if (!this.room) return;
      const offlineDeadline = this.room.host_offline_expires_at
        ? new Date(this.room.host_offline_expires_at).getTime()
        : null;
      if (offlineDeadline !== null && offlineDeadline > Date.now()) {
        await this.ctx.storage.setAlarm(offlineDeadline);
        return;
      }
      if (offlineDeadline !== null) {
        const host = this.findPlayer(this.room.room.host_player_id);
        if (host?.is_connected) {
          this.room.host_offline_expires_at = null;
          await this.ctx.storage.setAlarm(new Date(this.room.room.expires_at).getTime());
          await this.save();
          return;
        }
      }
      if (offlineDeadline === null) {
        const roomExpiry = new Date(this.room.room.expires_at).getTime();
        if (roomExpiry > Date.now()) {
          await this.ctx.storage.setAlarm(roomExpiry);
          return;
        }
      }
      this.broadcast({ type: "room_ended", reason: "expired" });
      this.room = null;
      await this.ctx.storage.deleteAll();
    });
  }

  private withLock<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task, task);
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }

  private async dispatch(name: string, args: JsonObject, roomCode: string): Promise<unknown> {
    if (name === "create_party_room" || name === "reaction_test_create_room") return this.createRoom(name, args, roomCode);
    if (!this.room || !this.isActive()) throw new Error("Room not found or expired.");
    if (this.room.room.code !== roomCode) throw new Error("Room not found or expired.");

    switch (name) {
      case "join_party_room":
        return this.joinRoom(args);
      case "reaction_test_join_room":
        return this.joinReactionTestRoom(args);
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
      case "reaction_test_get_state":
        return this.reactionTestGetState(args);
      case "reaction_test_prepare_mode":
        return this.reactionTestPrepareMode(args);
      case "reaction_test_start_signal":
        return this.reactionTestStartSignal(args);
      case "reaction_test_submit_response":
        return this.reactionTestSubmitResponse(args);
      case "reaction_test_finalize_signal":
        return this.reactionTestFinalizeSignal(args);
      case "reaction_test_finish_question":
        return this.reactionTestFinishQuestion(args);
      default:
        throw new Error("This game operation has not been migrated yet: " + name);
    }
  }

  private async createRoom(name: string, args: JsonObject, roomCode: string): Promise<unknown> {
    if (this.room) throw new Error("Room code already exists.");
    const displayName = validName(args.p_display_name);
    const gameSlug = name === "reaction_test_create_room" ? "reaction-test" : text(args.p_game_slug);
    if (!gameSlug) throw new Error("Game is required.");
    const maxPlayers = validateRoomCapacity(args.p_max_players, name === "reaction_test_create_room" ? 20 : 12);
    const createdAt = nowIso();
    const playerId = crypto.randomUUID();
    const roomId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + ROOM_TTL_MS).toISOString();
    const player: RoomPlayer = { id: playerId, name: displayName, is_host: true, is_connected: true, joined_at: createdAt, last_seen_at: createdAt, total_errors: 0 };
    this.room = {
      room: { id: roomId, code: roomCode, game_slug: gameSlug, status: "lobby", max_players: maxPlayers, host_player_id: playerId, created_at: createdAt, expires_at: expiresAt },
      players: [player],
      session: { id: crypto.randomUUID(), phase: "setup", round_number: 0, state: { question_index: 0, votes: {} }, revision: 0, updated_at: createdAt },
      private_states: {},
      undercover_assignments: {},
      undercover_ready: [],
      undercover_votes: {},
      host_offline_expires_at: null,
      reaction: { mode_index: 0, question_index: 0, signal_index: 0, signal: {}, signal_started_at: null, signal_deadline_at: null, signal_finalized_at: null, responses: {} },
    };
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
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
      const index = this.orderedPlayers(room).findIndex(player => player.id === playerId);
      if (index !== Number(state.turn ?? -1)) {
        const safe = { ...state };
        delete safe.lastStep;
        state = safe;
      }
    }
    return {
      room: { id: room.room.id, code: room.room.code, game_slug: gameSlug, status: room.room.status, max_players: room.room.max_players },
      players: this.orderedPlayers(room).map(player => ({ ...player })),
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
      players: this.orderedPlayers(room).map(player => ({ id: player.id, name: player.name, is_host: player.is_host })),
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

  private async leaveRoom(args: JsonObject): Promise<boolean> {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const playerId = text(args.p_player_id);
    const player = this.findPlayer(playerId)!;
    player.is_connected = false;
    player.last_seen_at = nowIso();
    if (player.is_host) {
      room.host_offline_expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await this.ctx.storage.setAlarm(Date.now() + 10 * 60 * 1000);
      this.broadcastEvent("lobby_update", { players_changed: true });
    }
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
    if (!phase || !Number.isInteger(roundNumber) || roundNumber < 1
      || !args.p_state || typeof args.p_state !== "object" || Array.isArray(args.p_state)
      || (args.p_private_state !== undefined && (!args.p_private_state || typeof args.p_private_state !== "object" || Array.isArray(args.p_private_state)))) {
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
    const players = this.orderedPlayers(room);
    const ownState = (player: RoomPlayer) => player.id === playerId ? privateState : room.private_states[player.id] ?? {};

    if (phase === "reveal" && slug === "broken-telephone") {
      const complete = players.every(player => ownState(player).step !== undefined);
      if (!complete) throw new Error("Cannot reveal before every player has submitted a turn.");
      return;
    }
    if (phase === "reveal" && slug === "know-me") {
      const complete = players.every(player => {
        const own = ownState(player);
        return own.answer !== undefined || own.guess !== undefined;
      });
      if (!complete) throw new Error("Cannot reveal before every player has submitted an answer.");
      return;
    }
    if (phase === "result" && slug === "ranking-chaos") {
      if (state.index === undefined || state.index === null) throw new Error("Missing active round index.");
      const roundKey = String(state.index);
      const complete = players.every(player => objectValue(ownState(player).answers)[roundKey] !== undefined);
      if (!complete) throw new Error("Cannot reveal before every player has submitted this round.");
      return;
    }
    if (phase === "result" && slug === "whodunit") {
      const candidates = Array.isArray(state.runoffCandidates) ? state.runoffCandidates.map(Number) : [];
      const complete = players.every((player, index) => {
        const own = ownState(player);
        if (candidates.length === 0) return own.vote !== undefined;
        return candidates.includes(index) || own.runoffVote !== undefined;
      });
      if (!complete) throw new Error("Cannot reveal before all eligible players have voted.");
      return;
    }
    throw new Error("Only the room host can advance this game phase.");
  }

  private setPrivateStates(args: JsonObject): number {
    const room = this.requireMember(args.p_player_id, text(args.p_game_slug));
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("Only the room host can initialize private player states.");
    if (!args.p_private_states || typeof args.p_private_states !== "object" || Array.isArray(args.p_private_states)) {
      throw new Error("Private player states must be an object.");
    }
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
    const pair = pairs[secureRandomInt(pairs.length)];
    const shuffled = secureShuffle(room.players);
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
      players: this.orderedPlayers(room).map(player => ({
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
    const shuffledActive = secureShuffle(active);
    room.session.phase = "expression";
    room.session.round_number += 1;
    room.session.state.current_player_ids = shuffledActive.map(player => player.id);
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
      if (items.length < 2 || items.length > 10) throw new Error("Choose 2 to 10 teams.");
      if (assignments.length < 1 || assignments.length > 30) throw new Error("Team draw supports 1 to 30 participants.");
      for (const item of assignments) {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid player assignment.");
        const assignment = item as JsonObject;
        if (typeof assignment.name !== "string" || !assignment.name.trim() || assignment.name.trim().length > 20
          || !Number.isInteger(Number(assignment.team)) || Number(assignment.team) < 1 || Number(assignment.team) > items.length) {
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
    const index = secureRandomInt(items.length);
    const result = items[index];
    const round = Number(room.session.state.round ?? 0) + 1;
    room.session.phase = "result";
    room.session.state = { ...room.session.state, result, round, result_index: index };
    room.session.revision += 1;
    room.session.updated_at = nowIso();
    room.room.status = "playing";
    return { result, round, revision: room.session.revision };
  }


  private joinReactionTestRoom(args: JsonObject): unknown {
    const room = this.requireRoom();
    if (room.room.game_slug !== "reaction-test" || room.room.status !== "lobby") throw new Error("找不到房間，或房間已開始／過期。");
    const displayName = validName(args.p_display_name);
    if (room.players.length >= room.room.max_players) throw new Error("房間人數已滿。");
    if (room.players.some(player => player.name.toLocaleLowerCase() === displayName.toLocaleLowerCase())) {
      throw new Error("這個房間已有人使用相同名稱。");
    }
    const playerId = crypto.randomUUID();
    room.players.push({ id: playerId, name: displayName, is_host: false, is_connected: true, joined_at: nowIso(), last_seen_at: nowIso(), total_errors: 0 });
    this.broadcastEvent("lobby_update", { players_changed: true });
    return { room_code: room.room.code, room_id: room.room.id, player_id: playerId, is_host: false, status: room.room.status, max_players: room.room.max_players };
  }

  private reactionTestGetState(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const playerId = text(args.p_player_id);
    const player = this.findPlayer(playerId)!;
    player.last_seen_at = nowIso();
    player.is_connected = true;
    const reaction = room.reaction;
    const responseKey = [reaction.mode_index, reaction.question_index, reaction.signal_index].join(":");
    const signal = { ...reaction.signal };
    delete signal.expected_action;
    return {
      room_code: room.room.code,
      status: room.room.status,
      mode_index: reaction.mode_index,
      question_index: reaction.question_index,
      signal_index: reaction.signal_index,
      signal,
      signal_started_at: reaction.signal_started_at,
      signal_deadline_at: reaction.signal_deadline_at,
      max_players: room.room.max_players,
      is_host: player.is_host,
      player_id: playerId,
      my_response: reaction.responses[responseKey]?.[playerId] ? {
        is_correct: reaction.responses[responseKey][playerId].is_correct,
        reaction_ms: reaction.responses[responseKey][playerId].reaction_ms,
      } : null,
      players: this.orderedPlayers(room).map(item => ({ id: item.id, name: item.name, is_host: item.is_host, total_errors: item.total_errors ?? 0 })),
    };
  }

  private reactionTestPrepareMode(args: JsonObject): boolean {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const me = this.findPlayer(text(args.p_player_id))!;
    const modeIndex = Number(args.p_mode_index);
    if (!me.is_host) throw new Error("只有房主可以準備下一模式。");
    if (room.room.status !== "playing" || room.reaction.mode_index !== modeIndex || room.reaction.question_index !== 0) {
      throw new Error("目前房間狀態不允許切換模式。");
    }
    room.reaction.signal = { phase: "rules" };
    room.reaction.signal_index = 0;
    room.reaction.signal_started_at = null;
    room.reaction.signal_deadline_at = null;
    room.reaction.signal_finalized_at = null;
    this.broadcastEvent("mode_rules", { mode_index: modeIndex });
    return true;
  }

  private reactionTestStartSignal(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("只有房主可以發送訊號。");
    const modeIndex = Number(args.p_mode_index);
    const questionIndex = Number(args.p_question_index);
    const signalIndex = Number(args.p_signal_index);
    const duration = Number(args.p_duration_ms);
    const signal = objectValue(args.p_signal);
    if (!["lobby", "playing"].includes(room.room.status)) throw new Error("房間目前不能開始訊號。");
    if (room.room.status === "lobby") {
      if (modeIndex !== 0 || questionIndex !== 0 || signalIndex !== 0) throw new Error("新房間必須從第一模式第一題第一個訊號開始。");
    } else if (room.reaction.signal.expected_action !== undefined) {
      if (room.reaction.signal_finalized_at === null) throw new Error("上一個訊號尚未結算，不能開始下一個訊號。");
      if (modeIndex !== room.reaction.mode_index || questionIndex !== room.reaction.question_index || signalIndex !== room.reaction.signal_index + 1) {
        throw new Error("訊號順序無效，必須依序完成本題所有訊號。");
      }
    } else if (modeIndex !== room.reaction.mode_index || questionIndex !== room.reaction.question_index || signalIndex !== 0) {
      throw new Error("新題目必須從目前題目的第一個訊號開始。");
    }
    if (!Number.isInteger(modeIndex) || modeIndex < 0 || modeIndex > 2 || !Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex > 9 || !Number.isInteger(signalIndex) || signalIndex < 0 || signalIndex > 5) {
      throw new Error("題目參數無效。");
    }
    if (!Number.isInteger(duration) || duration < 400 || duration > 6000) throw new Error("訊號時間無效。");
    const expected = text(signal.expected_action);
    if (!["拍手", "舉手", "蹲下", "摸頭", "保持不動"].includes(expected)) throw new Error("訊號規則無效。");
    const started = nowIso();
    const publicSignal = { ...signal };
    delete publicSignal.expected_action;
    room.room.status = "playing";
    room.reaction.mode_index = modeIndex;
    room.reaction.question_index = questionIndex;
    room.reaction.signal_index = signalIndex;
    room.reaction.signal = { ...signal, expected_action: expected };
    room.reaction.signal_started_at = started;
    room.reaction.signal_deadline_at = new Date(Date.now() + duration).toISOString();
    room.reaction.signal_finalized_at = null;
    this.broadcastEvent("signal", { mode_index: modeIndex, question_index: questionIndex, signal_index: signalIndex, signal: publicSignal, signal_started_at: started, duration_ms: duration });
    return { signal_started_at: started, signal: publicSignal };
  }

  private reactionTestSubmitResponse(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const playerId = text(args.p_player_id);
    const action = text(args.p_action);
    const reaction = room.reaction;
    if (room.room.status !== "playing") throw new Error("目前沒有進行中的訊號。");
    if (reaction.signal.expected_action === undefined || !reaction.signal_deadline_at || reaction.signal_finalized_at !== null) {
      throw new Error("目前沒有可回應的有效訊號。");
    }
    if (!["拍手", "舉手", "蹲下", "摸頭"].includes(action)) throw new Error("反應動作無效。");
    if (Date.now() > new Date(reaction.signal_deadline_at).getTime()) throw new Error("反應時間已結束。");
    const responseKey = [reaction.mode_index, reaction.question_index, reaction.signal_index].join(":");
    const responses = reaction.responses[responseKey] ?? (reaction.responses[responseKey] = {});
    if (responses[playerId]) throw new Error("這個訊號已經記錄過你的反應。");
    const elapsed = Math.max(0, Date.now() - new Date(reaction.signal_started_at ?? nowIso()).getTime());
    const correct = action === reaction.signal.expected_action;
    const response = { is_correct: correct, reaction_ms: elapsed, action };
    responses[playerId] = response;
    if (!correct) {
      const player = this.findPlayer(playerId)!;
      player.total_errors = (player.total_errors ?? 0) + 1;
    }
    return { is_correct: correct, reaction_ms: elapsed };
  }

  private reactionTestFinalizeSignal(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("只有房主可以結束訊號。");
    const reaction = room.reaction;
    if (room.room.status !== "playing" || !reaction.signal.expected_action || !reaction.signal_deadline_at) {
      throw new Error("目前沒有可結算的有效訊號。");
    }
    if (reaction.signal_finalized_at !== null) throw new Error("這個訊號已經結算。");
    if (Date.now() < new Date(reaction.signal_deadline_at).getTime()) throw new Error("訊號尚未結束，不能提前結算。");
    const responseKey = [reaction.mode_index, reaction.question_index, reaction.signal_index].join(":");
    let missed = 0;
    if (reaction.signal.expected_action !== "保持不動") {
      const responses = reaction.responses[responseKey] ?? (reaction.responses[responseKey] = {});
      for (const player of room.players) {
        if (!responses[player.id]) {
          responses[player.id] = { is_correct: false, reaction_ms: null, action: null };
          player.total_errors = (player.total_errors ?? 0) + 1;
          missed += 1;
        }
      }
    }
    reaction.signal_finalized_at = nowIso();
    this.broadcastEvent("signal_finalized", { signal_index: reaction.signal_index, missed_count: missed });
    return { missed_count: missed };
  }

  private reactionTestFinishQuestion(args: JsonObject): unknown {
    const room = this.requireMember(args.p_player_id, "reaction-test");
    const me = this.findPlayer(text(args.p_player_id))!;
    if (!me.is_host) throw new Error("只有房主可以結束題目。");
    const final = args.p_is_final;
    if (typeof final !== "boolean") throw new Error("結束遊戲參數無效。");
    const reaction = room.reaction;
    if (room.room.status !== "playing" || reaction.signal.expected_action === undefined || reaction.signal_finalized_at === null) {
      throw new Error("最後一個訊號尚未完成結算。");
    }
    const expectedLast = [0, 0, 0, 0, 0, 1, 2, 3, 4, 5][reaction.question_index] ?? -1;
    if (reaction.signal_index !== expectedLast) throw new Error("本題還有訊號尚未完成，不能結束題目。");
    const completedMode = reaction.mode_index;
    const completedQuestion = reaction.question_index;
    if (final) {
      if (completedMode !== 2 || completedQuestion !== 9) throw new Error("只有完成第三模式最後一題才能結束遊戲。");
      room.room.status = "finished";
    } else {
      const nextMode = Number(args.p_next_mode_index);
      const nextQuestion = Number(args.p_next_question_index);
      if (!Number.isInteger(nextMode) || !Number.isInteger(nextQuestion)) throw new Error("下一題參數無效。");
      if (completedQuestion < 9) {
        if (nextMode !== completedMode || nextQuestion !== completedQuestion + 1) throw new Error("下一題順序無效。");
      } else if (completedMode < 2) {
        if (nextMode !== completedMode + 1 || nextQuestion !== 0) throw new Error("下一模式順序無效。");
      } else {
        throw new Error("第三模式最後一題必須結束遊戲。");
      }
      reaction.mode_index = nextMode;
      reaction.question_index = nextQuestion;
      reaction.signal_index = 0;
    }
    reaction.signal = {};
    reaction.signal_started_at = null;
    reaction.signal_deadline_at = null;
    reaction.signal_finalized_at = null;
    const players = this.orderedPlayers(room).map(player => ({ id: player.id, name: player.name, is_host: player.is_host, total_errors: player.total_errors ?? 0 }));
    const payload = { is_final: final, completed_mode_index: completedMode, completed_question_index: completedQuestion, next_mode_index: args.p_next_mode_index ?? null, next_question_index: args.p_next_question_index ?? null, players };
    this.broadcastEvent("question_finished", payload);
    if (final) this.broadcastEvent("room_finished", payload);
    return { is_final: final, completed_mode_index: completedMode, completed_question_index: completedQuestion, players };
  }

  private snapshotFor(playerId: string): unknown {
    const room = this.requireMember(playerId);
    return this.getPartyGameSession({ p_player_id: playerId, p_game_slug: room.room.game_slug });
  }
  private findPlayer(playerId: string): RoomPlayer | undefined {
    return this.room?.players.find(player => player.id === playerId);
  }
  private orderedPlayers(room: RoomState): RoomPlayer[] {
    return [...room.players].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.id.localeCompare(b.id));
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
    for (const socket of this.ctx.getWebSockets()) {
      try {
        const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
        const playerId = attachment?.playerId;
        if (!playerId || !this.findPlayer(playerId)) continue;
        socket.send(JSON.stringify({
          type: "broadcast",
          event: "room_update",
          payload: this.snapshotFor(playerId),
        }));
      } catch {
        // A closed or unauthenticated socket is skipped.
      }
    }
  }
  private async save(): Promise<void> {
    if (this.room) await this.ctx.storage.put("room", this.room);
  }
  private broadcastEvent(event: string, payload: unknown): void {
    this.broadcast({ type: "broadcast", event, payload });
  }
  private broadcast(message: unknown): void {
    const payload = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
        if (!attachment?.playerId || !this.findPlayer(attachment.playerId)) continue;
        socket.send(payload);
      } catch {
        // Unauthenticated or closed sockets are never sent room data.
      }
    }
  }
}
