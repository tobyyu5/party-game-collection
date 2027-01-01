"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type PartyPlayer = { id: string; name: string; is_host: boolean; is_connected: boolean; is_ready: boolean; joined_at: string };
export type PartyGameSnapshot = {
  room: { id: string; code: string; game_slug: string; status: string; max_players: number };
  players: PartyPlayer[];
  session: { id: string; phase: string; round_number: number; state: Record<string, unknown>; revision: number; updated_at: string };
  private_state: Record<string, unknown>;
  private_states: Record<string, Record<string, unknown>>;
};

function definitiveRoomEnd(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Room not found or player is not a member\.|Game session is not available\./i.test(message);
}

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
  leaveRoom: () => Promise<void>;
  kickPlayer: (targetPlayerId: string) => Promise<void>;
  toggleReady: () => Promise<void>;
  confirmStart: () => boolean;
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
  const heartbeatInFlight = useRef(false);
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
    const base = data as PartyGameSnapshot;
    const { data: readinessData, error: readinessError } = await client.rpc("get_party_game_readiness", {
      p_room_code: activeCode, p_game_slug: gameSlug, p_player_id: activeId
    });
    if (readinessError) throw readinessError;
    const readiness = new Map<string, boolean>(
      ((readinessData as { players?: Array<{ id: string; is_ready: boolean }> })?.players ?? [])
        .map(player => [player.id, player.is_ready])
    );
    const enriched = {
      ...base,
      players: base.players.map(player => ({ ...player, is_ready: readiness.get(player.id) ?? true }))
    };
    setSnapshot(enriched);
    return enriched;
  }, [gameSlug, playerId, snapshot?.room.code]);

  useEffect(() => {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { code?: string; playerId?: string; name?: string };
      if (!saved.code || !saved.playerId) return;
      setName(saved.name ?? "");
      setPlayerId(saved.playerId);
      void refresh(saved.code, saved.playerId).catch(error => {
        if (definitiveRoomEnd(error)) {
          window.localStorage.removeItem(storageKey);
          setPlayerId("");
          setSnapshot(null);
          setNotice("上次的房間已結束或你的連線資格已失效，請重新加入。");
        } else {
          setNotice("連線暫時中斷，已保留房間資料；重新連線後會自動恢復。");
        }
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
        const { data: readinessData, error: readinessError } = await client.rpc("get_party_game_readiness", {
          p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_player_id: playerId
        });
        if (readinessError) throw readinessError;
        const readiness = new Map<string, boolean>(
          ((readinessData as { players?: Array<{ id: string; is_ready: boolean }> })?.players ?? [])
            .map(player => [player.id, player.is_ready])
        );
        const base = data as PartyGameSnapshot;
        if (active) setSnapshot({
          ...base,
          players: base.players.map(player => ({ ...player, is_ready: readiness.get(player.id) ?? true }))
        });
      } catch (error) {
        if (!active) return;
        if (definitiveRoomEnd(error)) {
          window.localStorage.removeItem(storageKey);
          setPlayerId("");
          setSnapshot(null);
          setNotice("房主已結束房間，已返回遊戲入口。");
          return;
        }
        setNotice(error instanceof Error ? error.message : "房間同步暫時中斷。");
      }
    };
    const heartbeat = async () => {
      if (heartbeatInFlight.current) return;
      heartbeatInFlight.current = true;
      try {
        const { data, error } = await client.rpc("touch_party_game_player", {
          p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_player_id: playerId
        });
        if (error) throw error;
        if (data === false) {
          // A false heartbeat means the server no longer recognizes this active
          // membership. Confirm with the authoritative reader before clearing
          // the locally stored bearer session.
          try {
            await client.rpc("get_party_game_session", {
              p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_player_id: playerId
            }).then(({ error: refreshError }) => {
              if (refreshError) throw refreshError;
            });
          } catch (verifyError) {
            if (active && definitiveRoomEnd(verifyError)) {
              window.localStorage.removeItem(storageKey);
              setPlayerId("");
              setSnapshot(null);
              setNotice("房間已結束或你的連線資格已失效，請重新加入。");
            } else if (active) {
              setNotice("連線暫時中斷，保留房間資料並等待重新確認。");
            }
          }
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "房間連線更新失敗，正在重試。");
      } finally {
        heartbeatInFlight.current = false;
      }
    };
    const pollTimer = window.setInterval(() => void poll(), 1000);
    const heartbeatTimer = window.setInterval(() => void heartbeat(), 15000);
    return () => {
      active = false;
      window.clearInterval(pollTimer);
      window.clearInterval(heartbeatTimer);
    };
  }, [gameSlug, playerId, snapshot?.room.code, storageKey]);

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
    if (input.phase === "setup") {
      const { data: resetReady, error: readyError } = await client.rpc("reset_party_game_readiness", {
        p_room_code: snapshot.room.code, p_game_slug: gameSlug, p_host_player_id: playerId
      });
      if (readyError) throw readyError;
      if (resetReady !== true) throw new Error("新一局已重設，但無法重設玩家準備狀態。");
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

  const toggleReady = useCallback(async () => {
    if (!snapshot || !playerId || snapshot.session.phase !== "setup") return;
    const current = snapshot.players.find(player => player.id === playerId)?.is_ready ?? true;
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { data, error } = await client.rpc("set_party_game_player_ready", {
      p_room_code: snapshot.room.code, p_game_slug: gameSlug,
      p_player_id: playerId, p_is_ready: !current
    });
    if (error) throw error;
    if (data !== true) throw new Error("準備狀態更新失敗，請確認房間仍在等待開始。");
    await refresh();
  }, [gameSlug, playerId, refresh, snapshot]);

  const confirmStart = useCallback(() => {
    if (!isHost || !snapshot) return false;
    const unready = snapshot.players.filter(player => !player.is_ready);
    if (unready.length === 0) return true;
    return window.confirm(`還有 ${unready.length} 位玩家尚未準備。仍要開始遊戲嗎？`);
  }, [isHost, snapshot]);

  const leaveRoom = useCallback(async () => {
    if (!snapshot?.room.code || !playerId) return;
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { data, error } = await client.rpc("leave_party_game_room", {
      p_room_code: snapshot.room.code,
      p_game_slug: gameSlug,
      p_player_id: playerId,
    });
    if (error) throw error;
    if (data !== true) throw new Error("房間已結束或離房操作未獲伺服器確認。");
    window.localStorage.removeItem(storageKey);
    setPlayerId("");
    setSnapshot(null);
    setJoinCode("");
    setNotice(isHost ? "你已結束房間，所有玩家將離開。" : "已離開房間。");
  }, [gameSlug, isHost, playerId, snapshot?.room.code, storageKey]);

  const kickPlayer = useCallback(async (targetPlayerId: string) => {
    if (!snapshot || !playerId || !isHost) throw new Error("只有房主可以移除玩家。");
    if (!targetPlayerId || targetPlayerId === playerId) throw new Error("不能移除房主本人。");
    const client = getSupabaseBrowserClient();
    if (!client) throw new Error("多人連線設定尚未完成。");
    const { data, error } = await client.rpc("kick_party_game_player", {
      p_room_code: snapshot.room.code,
      p_game_slug: gameSlug,
      p_host_player_id: playerId,
      p_target_player_id: targetPlayerId,
    });
    if (error) throw error;
    if (data !== true) throw new Error("移除玩家失敗，請重新整理房間名單。");
    await refresh();
    setNotice("已將玩家移出房間。");
  }, [gameSlug, isHost, playerId, refresh, snapshot]);

  const value: RoomContextValue = {
    gameSlug, name, setName, joinCode, setJoinCode, snapshot, playerId, busy, notice, setNotice,
    isHost, createRoom: () => enter("create"), joinRoom: () => enter("join"),
    refresh: () => refresh(), saveSession, initializePrivateStates, leaveRoom, kickPlayer, toggleReady, confirmStart
  };

  return <RoomContext.Provider value={value}>
    <section className="game-panel" style={{ marginBottom: 20 }}>
      {!snapshot ? <>
        <div className="step-label">MULTIPLAYER ROOM · 多人房間</div>
        <h2>建立或加入房間</h2>
        <p>每位玩家使用自己的裝置加入同一個房間，遊戲進度會同步更新。</p>
        <label>你的暱稱<input value={name} onChange={event => setName(event.target.value)} maxLength={20} placeholder="輸入暱稱" /></label>
        <button className="game-primary" disabled={busy} onClick={() => void enter("create")}>建立房間 ↗</button>
        <div className="or-line"><span>或</span></div>
        <label>房間代碼<input value={joinCode} onChange={event => setJoinCode(event.target.value.toUpperCase().slice(0, 6))} maxLength={6} placeholder="輸入六位數房號" /></label>
        <button className="game-secondary" disabled={busy || joinCode.trim().length < 4} onClick={() => void enter("join")}>加入房間</button>
        {notice && <p className="game-notice">{notice}</p>}
      </> : <>
        <div className="step-label">ROOM {snapshot.room.code}</div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>{snapshot.players.length} / {snapshot.room.max_players} 位玩家</h2>
          <span>{isHost ? "你是房主" : "已加入房間"}</span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
          {snapshot.players.map(player => <span key={player.id} className="player-chip" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {player.name}{player.is_host ? " · 房主" : ""}{player.is_ready ? " · 已準備" : " · 未準備"}
            {isHost && !player.is_host && <button type="button" className="game-secondary" style={{ padding: "3px 8px", fontSize: 12 }} onClick={() => {
              if (window.confirm(`確定要將「${player.name}」移出房間嗎？`)) void kickPlayer(player.id).catch(error => setNotice(error instanceof Error ? error.message : "移除玩家失敗，請重試。"));
            }}>移除</button>}
          </span>)}
        </div>
        <div className="game-notice" style={{ margin: "10px 0" }}>
          <strong>準備狀態：{snapshot.players.filter(player => player.is_ready).length} / {snapshot.players.length} 人已準備</strong>
          <p style={{ margin: "4px 0 0" }}>{notice || "每位玩家可自行切換準備狀態；房主可在未全員準備時選擇繼續開始。"}</p>
        </div>
        {snapshot.session.phase === "setup" && <button className="game-secondary" disabled={busy} onClick={() => void toggleReady().catch(error => setNotice(error instanceof Error ? error.message : "準備狀態更新失敗。"))}>
          {snapshot.players.find(player => player.id === playerId)?.is_ready ? "取消準備" : "我準備好了"}
        </button>}
        <button className="game-secondary" onClick={() => void leaveRoom().catch(error => setNotice(error instanceof Error ? error.message : "離開房間失敗，請重試。"))}>離開房間</button>
      </>}
    </section>
    {snapshot && children}
  </RoomContext.Provider>;
}
