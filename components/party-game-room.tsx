"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import RoomEntryPanel from "@/components/room-entry-panel";
import RoomLobbyPanel from "@/components/room-lobby-panel";
import { clearRoomInviteParam } from "@/lib/room-invite";

export type PartyPlayer = { id: string; name: string; is_host: boolean; is_connected: boolean; joined_at: string };
export type PartyGameSnapshot = {
  room: { id: string; code: string; game_slug: string; status: string; max_players: number };
  players: PartyPlayer[];
  session: { id: string; phase: string; round_number: number; state: Record<string, unknown>; revision: number; updated_at: string };
  private_state: Record<string, unknown>;
  private_states: Record<string, Record<string, unknown>>;
};

type SaveInput = { phase: string; roundNumber?: number; state: Record<string, unknown>; privateState?: Record<string, unknown>; expectedRevision?: number };
type RoomContextValue = {
  gameSlug: string;
  name: string;
  setName: (value: string) => void;
  joinCode: string;
  setJoinCode: (value: string) => void;
  snapshot: PartyGameSnapshot | null;
  playerId: string;
  busy: boolean;
  notice: string;
  setNotice: (value: string) => void;
  isHost: boolean;
  createRoom: () => Promise<void>;
  joinRoom: () => Promise<void>;
  refresh: () => Promise<PartyGameSnapshot | null>;
  saveSession: (input: SaveInput) => Promise<PartyGameSnapshot>;
  initializePrivateStates: (states: Record<string, Record<string, unknown>>) => Promise<PartyGameSnapshot | null>;
  leaveRoom: () => void;
};

const RoomContext = createContext<RoomContextValue | null>(null);

export function usePartyGameRoom() {
  const value = useContext(RoomContext);
  if (!value) throw new Error("usePartyGameRoom must be used inside PartyGameRoomProvider.");
  return value;
}

export function PartyGameRoomProvider({ gameSlug, maxPlayers = 12, children }: { gameSlug: string; maxPlayers?: number; children: ReactNode }) {
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [snapshot, setSnapshot] = useState<PartyGameSnapshot | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("建立房間後，把房號分享給朋友；其他玩家可用自己的裝置加入。");
  const storageKey = "party-game-room:" + gameSlug;
  const isHost = Boolean(snapshot?.players.find(player => player.id === playerId)?.is_host);

  const refresh = useCallback(async (code?: string, id?: string): Promise<PartyGameSnapshot | null> => {
    const activeCode = code ?? snapshot?.room.code;
    const activeId = id ?? playerId;
    if (!activeCode || !activeId) return null;
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { data, error } = await client.rpc("get_party_game_session", {
      p_room_code: activeCode, p_game_slug: gameSlug, p_player_id: activeId
    });
    if (error) throw error;
    setSnapshot(data as PartyGameSnapshot);
    return data as PartyGameSnapshot;
  }, [gameSlug, playerId, snapshot?.room.code]);

  useEffect(() => {
    const invitedCode = new URLSearchParams(window.location.search).get("room");
    if (invitedCode) setJoinCode(invitedCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8));
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("room")) return;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { code?: string; playerId?: string; name?: string };
      if (!saved.code || !saved.playerId) return;
      setName(saved.name ?? "");
      setPlayerId(saved.playerId);
      void refresh(saved.code, saved.playerId).catch(error => {
        window.localStorage.removeItem(storageKey);
        setPlayerId("");
        setSnapshot(null);
        setNotice(error instanceof Error ? error.message : "無法恢復房間，請重新加入。");
      });
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  // Session restore runs once for this game route.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameSlug]);

  useEffect(() => {
    if (!snapshot || !playerId) return;
    let active = true;
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const poll = async () => {
      try {
        const { data, error } = await client.rpc("get_party_game_session", {
          p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_player_id: playerId
        });
        if (error) throw error;
        if (active) setSnapshot(data as PartyGameSnapshot);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "房間同步暫時中斷。");
      }
    };
    const heartbeat = async () => {
      try {
        await client.rpc("touch_party_game_player", {
          p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_player_id: playerId
        });
      } catch {
        // A later heartbeat retries; stale presence expires server-side after 45 seconds.
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void heartbeat();
    };
    void heartbeat();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);
    const pollTimer = window.setInterval(() => void poll(), 1000);
    const heartbeatTimer = window.setInterval(() => void heartbeat(), 15000);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleVisibilityChange);
      window.clearInterval(pollTimer);
      window.clearInterval(heartbeatTimer);
    };
  }, [gameSlug, playerId, snapshot?.room.code]);

  async function enter(kind: "create" | "join") {
    if (!name.trim()) { setNotice("請先輸入暱稱。"); return; }
    setBusy(true);
    setNotice("");
    try {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error("多人連線設定尚未完成。");
      const { data, error } = await client.rpc(kind === "create" ? "create_party_room" : "join_party_room",
        kind === "create"
          ? { p_game_slug: gameSlug, p_display_name: name.trim(), p_max_players: maxPlayers }
          : { p_room_code: joinCode.trim().toUpperCase(), p_display_name: name.trim() });
      if (error) throw error;
      const result = data as { room_code: string; player_id: string };
      clearRoomInviteParam();
      setPlayerId(result.player_id);
      window.localStorage.setItem(storageKey, JSON.stringify({ code: result.room_code, playerId: result.player_id, name: name.trim() }));
      await refresh(result.room_code, result.player_id);
      setNotice(kind === "create" ? "房間已建立，你是主持人。請等朋友加入後開始。" : "已加入房間，等待主持人開始。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "無法進入房間。");
    } finally {
      setBusy(false);
    }
  }

  const saveSession = useCallback(async (input: SaveInput): Promise<PartyGameSnapshot> => {
    if (!snapshot || !playerId) throw new Error("請先加入房間。");
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { error } = await client.rpc("save_party_game_session", {
      p_room_code: snapshot.room.code,
      p_game_slug: gameSlug,
      p_player_id: playerId,
      p_expected_revision: input.expectedRevision ?? snapshot.session.revision,
      p_phase: input.phase,
      p_round_number: input.roundNumber ?? snapshot.session.round_number,
      p_state: input.state,
      p_private_state: input.privateState ?? snapshot.private_state ?? {}
    });
    if (error) {
      await refresh().catch(() => undefined);
      throw error;
    }
    const next = await refresh();
    if (!next) throw new Error("無法讀取最新房間狀態。");
    return next;
  }, [gameSlug, playerId, refresh, snapshot]);

  const initializePrivateStates = useCallback(async (states: Record<string, Record<string, unknown>>): Promise<PartyGameSnapshot | null> => {
    if (!snapshot || !playerId || !isHost) throw new Error("只有房主可以初始化玩家私密資料。");
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { error } = await client.rpc("set_party_game_private_states", {
      p_room_code: snapshot.room.code, p_game_slug: gameSlug,
      p_player_id: playerId, p_private_states: states
    });
    if (error) throw error;
    return await refresh();
  }, [gameSlug, isHost, playerId, refresh, snapshot]);

  const leaveRoom = useCallback(() => {
    if (snapshot && playerId) {
      const client = getSupabaseBrowserClient();
      if (client) {
        void (async () => {
          try {
            await client.rpc("leave_party_game_room", {
              p_room_code: snapshot.room.code,
              p_game_slug: gameSlug,
              p_player_id: playerId
            });
          } catch {
            // The 45-second heartbeat timeout remains the fallback.
          }
        })();
      }
    }
    window.localStorage.removeItem(storageKey);
    setPlayerId("");
    setSnapshot(null);
    setJoinCode("");
    setNotice("已離開房間。");
  }, [gameSlug, playerId, snapshot, storageKey]);

  const value: RoomContextValue = {
    gameSlug, name, setName, joinCode, setJoinCode, snapshot, playerId, busy, notice, setNotice,
    isHost, createRoom: () => enter("create"), joinRoom: () => enter("join"),
    refresh: () => refresh(), saveSession, initializePrivateStates, leaveRoom
  };

  return <RoomContext.Provider value={value}>
    {!snapshot ? <section className="room-entry-shell" style={{ marginBottom: 20 }}>
      <RoomEntryPanel
        name={name}
        onNameChange={setName}
        roomCode={joinCode}
        onRoomCodeChange={setJoinCode}
        roomCodeLength={6}
        busy={busy}
        onCreate={() => void enter("create")}
        onJoin={() => void enter("join")}
        notice={notice}
        description="每位玩家使用自己的裝置加入同一個房間，遊戲進度會同步更新。"
      />
    </section> : <RoomLobbyPanel
      roomCode={snapshot.room.code}
      players={snapshot.players.map(player => ({ id: player.id, name: player.name, isHost: player.is_host, isConnected: player.is_connected }))}
      maxPlayers={snapshot.room.max_players}
      isHost={isHost}
      status={snapshot.session.phase === "setup" ? "等待玩家加入與房主設定" : snapshot.session.phase === "finished" ? "本局已結束" : `遊戲進行中 · 第 ${snapshot.session.round_number} 回合`}
      notice={notice || "玩家名單會自動更新。"}
      onNotice={setNotice}
    >
      {children}
      <button className="game-secondary" onClick={leaveRoom}>離開房間</button>
    </RoomLobbyPanel>}
  </RoomContext.Provider>;
}
