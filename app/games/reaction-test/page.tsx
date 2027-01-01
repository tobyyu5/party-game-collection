"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type ModeId = "color" | "command" | "chaos";
type Stage = "welcome" | "setup" | "rules" | "ready" | "countdown" | "playing" | "review" | "modeResult" | "final" | "syncSetup" | "syncLobby" | "syncRules" | "syncCountdown" | "syncPlaying" | "syncReview" | "syncModeResult" | "syncFinal";
function definitiveReactionRoomEnd(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /房間不存在或已過期|玩家驗證失敗/.test(message);
}

type SyncPlayer = { id: string; name: string; is_host: boolean; total_errors: number; is_ready: boolean };
type Signal = { label: string; color: string; shape?: string; action: string; noAction?: boolean };

const MODES: { id: ModeId; number: string; title: string; subtitle: string; tone: string; description: string; rules: string[] }[] = [
  { id: "color", number: "01", title: "眼明手快", subtitle: "看顏色，做動作", tone: "mint", description: "看到顏色就立刻做出對應動作，灰色是陷阱，必須保持不動。", rules: ["紅色＝拍手", "藍色＝舉手", "綠色＝蹲下", "黃色＝摸頭", "灰色＝保持不動"] },
  { id: "command", number: "02", title: "指令陷阱", subtitle: "看懂文字，不要被騙", tone: "amber", description: "以文字指令為準。遇到「不要」指令時，改做指定動作以外的下一個動作；「不要動」則完全不動。", rules: ["拍手／舉手／蹲下／摸頭＝照文字做", "不要拍手＝舉手", "不要舉手＝蹲下", "不要蹲下＝摸頭", "不要摸頭＝拍手", "不要動＝保持不動"] },
  { id: "chaos", number: "03", title: "極限混亂", subtitle: "顏色 × 圖案，雙重判斷", tone: "violet", description: "同時判斷顏色與圖案，只有組合完全符合才做動作。", rules: ["紅色＋圓形＝拍手", "紅色＋三角形＝舉手", "藍色＋圓形＝蹲下", "藍色＋三角形＝摸頭", "灰色＋任意圖案＝保持不動", "未列出的顏色／圖案組合＝保持不動；後段會出現正方形與星形"] },
];

const COLORS = [
  { name: "紅色", value: "#e64b4b" }, { name: "藍色", value: "#3979dc" },
  { name: "綠色", value: "#299b69" }, { name: "黃色", value: "#e8b52f" },
  { name: "灰色", value: "#8b8d93" },
];
const LIMITS = [2000, 2000, 1500, 1500, 1200, 1500, 1200, 1000, 800, 600];
const SIGNAL_COUNTS = [1, 1, 1, 1, 1, 2, 3, 4, 5, 6];

function buildSignal(mode: ModeId, questionIndex = 0): Signal {
  if (mode === "color") {
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    return { label: c.name, color: c.value, action: ({ 紅色: "拍手", 藍色: "舉手", 綠色: "蹲下", 黃色: "摸頭", 灰色: "保持不動" } as Record<string, string>)[c.name], noAction: c.name === "灰色" };
  }
  if (mode === "command") {
    const basic: Array<{ label: string; action: string; noAction?: boolean }> = [
      { label: "拍手", action: "拍手" }, { label: "舉手", action: "舉手" },
      { label: "蹲下", action: "蹲下" }, { label: "摸頭", action: "摸頭" },
      { label: "不要動", action: "保持不動", noAction: true },
    ];
    const negations: Array<{ label: string; action: string; noAction?: boolean }> = [
      { label: "不要拍手", action: "舉手" }, { label: "不要舉手", action: "蹲下" },
      { label: "不要蹲下", action: "摸頭" }, { label: "不要摸頭", action: "拍手" },
    ];
    const options = questionIndex < 2 ? basic : questionIndex < 5 ? [...basic, ...negations.slice(0, 2)] : [...basic, ...negations];
    const item = options[Math.floor(Math.random() * options.length)];
    const background = COLORS[Math.floor(Math.random() * COLORS.length)].value;
    return { label: item.label, color: background, action: item.action, noAction: item.noAction };
  }
  const combos = [
    { c: "紅色", s: "圓形", action: "拍手" }, { c: "紅色", s: "三角形", action: "舉手" },
    { c: "藍色", s: "圓形", action: "蹲下" }, { c: "藍色", s: "三角形", action: "摸頭" },
    { c: "灰色", s: "圓形", action: "保持不動" }, { c: "灰色", s: "三角形", action: "保持不動" },
  ];
  if (questionIndex >= 2) combos.push(
    { c: "綠色", s: "圓形", action: "保持不動" }, { c: "綠色", s: "三角形", action: "保持不動" },
    { c: "黃色", s: "圓形", action: "保持不動" }, { c: "黃色", s: "三角形", action: "保持不動" },
  );
  if (questionIndex >= 5) {
    for (const color of ["紅色", "藍色", "綠色", "黃色", "灰色"]) {
      combos.push({ c: color, s: "正方形", action: "保持不動" }, { c: color, s: "星形", action: "保持不動" });
    }
  }
  const item = combos[Math.floor(Math.random() * combos.length)];
  return { label: item.c, color: ({ 紅色: "#e64b4b", 藍色: "#3979dc", 綠色: "#299b69", 黃色: "#e8b52f", 灰色: "#8b8d93" } as Record<string, string>)[item.c], shape: item.s, action: item.action, noAction: item.action === "保持不動" };
}

export default function ReactionTestGame() {
  const [stage, setStage] = useState<Stage>("welcome");
  const [syncName, setSyncName] = useState("");
  const [syncRoomInput, setSyncRoomInput] = useState("");
  const [syncRoomCode, setSyncRoomCode] = useState("");
  const [syncPlayerId, setSyncPlayerId] = useState("");
  const [syncIsHost, setSyncIsHost] = useState(false);
  const [syncPlayers, setSyncPlayers] = useState<SyncPlayer[]>([]);
  const [syncSignal, setSyncSignal] = useState<Signal | null>(null);
  const [syncSignalDuration, setSyncSignalDuration] = useState(1200);
  const [syncCompletedQuestion, setSyncCompletedQuestion] = useState(1);
  const [syncNextModeIndex, setSyncNextModeIndex] = useState(1);
  const [syncResponse, setSyncResponse] = useState<string | null>(null);
  const [syncConnected, setSyncConnected] = useState(false);
  const [syncError, setSyncError] = useState("");
  const syncChannelRef = useRef<RealtimeChannel | null>(null);
  const syncRefreshInFlightRef = useRef(false);
  const lastSyncRefreshRef = useRef(0);
  const [modeIndex, setModeIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [signalIndex, setSignalIndex] = useState(0);
  const [signal, setSignal] = useState<Signal | null>(null);
  const [players, setPlayers] = useState<string[]>(["玩家 1", "玩家 2", "玩家 3", "玩家 4"]);
  const [newName, setNewName] = useState("");
  const [questionErrors, setQuestionErrors] = useState<Record<string, number>>({});
  const [totalErrors, setTotalErrors] = useState<Record<string, number>>({});
  const [soundOn, setSoundOn] = useState(true);
  const [countdown, setCountdown] = useState(3);
  const audioRef = useRef<AudioContext | null>(null);
  const mode = MODES[modeIndex];
  const stageRef = useRef(stage);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  const questionNumber = questionIndex + 1;
  const signalCount = SIGNAL_COUNTS[questionIndex];
  const isChain = questionIndex >= 5;

  const sortedPlayers = useMemo(() => [...players].sort((a, b) => (totalErrors[a] ?? 0) - (totalErrors[b] ?? 0)), [players, totalErrors]);

  const tone = useCallback((frequency: number, duration = 0.12, type: OscillatorType = "sine") => {
    if (!soundOn || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioRef.current ?? new AudioContextClass();
      audioRef.current = ctx;
      if (ctx.state === "suspended") void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + duration);
    } catch { /* Audio is an enhancement; gameplay remains usable without it. */ }
  }, [soundOn]);

  const toneRef = useRef(tone);
  useEffect(() => { toneRef.current = tone; }, [tone]);

  useEffect(() => {
    const saved = window.localStorage.getItem("reaction-test-session");
    if (!saved) return;
    try {
      const session = JSON.parse(saved) as { roomCode?: string; playerId?: string; isHost?: boolean };
      if (!session.roomCode || !session.playerId) return;
      setSyncRoomCode(session.roomCode); setSyncPlayerId(session.playerId);
      setSyncIsHost(Boolean(session.isHost)); setStage("syncLobby");
    } catch {
      window.localStorage.removeItem("reaction-test-session");
    }
  }, []);

  const createSyncRoom = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) { setSyncError("尚未設定多人連線服務，請確認環境變數。"); return; }
    setSyncError("");
    const { data, error } = await client.rpc("reaction_test_create_room", {
      p_display_name: syncName.trim(), p_max_players: 20,
    });
    if (error) { setSyncError(error.message); return; }
    const room = data as { room_code: string; player_id: string; players?: SyncPlayer[] };
    setSyncRoomCode(room.room_code); setSyncPlayerId(room.player_id); setSyncIsHost(true);
    setSyncPlayers(room.players ?? []);
    window.localStorage.setItem("reaction-test-session", JSON.stringify({ roomCode: room.room_code, playerId: room.player_id, isHost: true }));
    setStage("syncLobby");
  };

  const joinSyncRoom = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) { setSyncError("尚未設定多人連線服務，請確認環境變數。"); return; }
    setSyncError("");
    const { data, error } = await client.rpc("reaction_test_join_room", {
      p_room_code: syncRoomInput.trim().toUpperCase(), p_display_name: syncName.trim(),
    });
    if (error) { setSyncError(error.message); return; }
    const room = data as { room_code: string; player_id: string };
    setSyncRoomCode(room.room_code); setSyncPlayerId(room.player_id); setSyncIsHost(false);
    window.localStorage.setItem("reaction-test-session", JSON.stringify({ roomCode: room.room_code, playerId: room.player_id, isHost: false }));
    setStage("syncLobby");
  };

  const toggleSyncReady = async () => {\n    const client = getSupabaseBrowserClient(); if (!client || !syncRoomCode || !syncPlayerId) return;\n    const me = syncPlayers.find(p => p.id === syncPlayerId); if (!me) return;\n    const { data, error } = await client.rpc("reaction_test_set_ready", { p_room_code: syncRoomCode, p_player_id: syncPlayerId, p_is_ready: !me.is_ready });\n    if (error || data !== true) { setSyncError(error?.message ?? "準備狀態更新失敗。"); return; }\n    const { data: state, error: stateError } = await client.rpc("reaction_test_get_state", { p_room_code: syncRoomCode, p_player_id: syncPlayerId });\n    if (stateError) { setSyncError(stateError.message); return; }\n    const { data: readiness, error: readinessError } = await client.rpc("reaction_test_get_readiness", { p_room_code: syncRoomCode, p_player_id: syncPlayerId });\n    if (readinessError) { setSyncError(readinessError.message); return; }\n    const readyMap = new Map<string, boolean>(((readiness as { players?: Array<{ id: string; is_ready: boolean }> })?.players ?? []).map(p => [p.id, p.is_ready]));\n    setSyncPlayers((((state as { players?: SyncPlayer[] }).players) ?? []).map(p => ({ ...p, is_ready: readyMap.get(p.id) ?? true })));\n  };\n\n  const kickSyncPlayer = async (targetPlayerId: string, targetName: string) => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncIsHost || !syncRoomCode || !syncPlayerId || targetPlayerId === syncPlayerId) return;
    if (!window.confirm(`確定要將「${targetName}」移出房間嗎？`)) return;
    setSyncError("");
    const { data, error } = await client.rpc("reaction_test_kick_player", {
      p_room_code: syncRoomCode, p_host_player_id: syncPlayerId, p_target_player_id: targetPlayerId,
    });
    if (error || data !== true) {
      setSyncError(error?.message ?? "移除玩家失敗，請重新整理房間名單。");
      return;
    }
    setSyncPlayers(current => current.filter(player => player.id !== targetPlayerId));
  };

  const leaveSyncRoom = async () => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncRoomCode || !syncPlayerId) {
      setSyncError("找不到有效的房間連線，請重新整理後再試。");
      return;
    }
    setSyncError("");
    const { data, error } = await client.rpc("reaction_test_leave_room", {
      p_room_code: syncRoomCode,
      p_player_id: syncPlayerId,
    });
    if (error || data !== true) {
      setSyncError(error?.message ?? "房間已結束或離房操作未獲伺服器確認。");
      return;
    }
    window.localStorage.removeItem("reaction-test-session");
    setSyncRoomCode(""); setSyncPlayerId(""); setSyncIsHost(false); setSyncPlayers([]);
    setStage("syncSetup");
  };

  const startSyncSignal = useCallback(async (targetMode: number, targetQuestion: number, targetSignal: number) => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncRoomCode || !syncPlayerId) return;
    const next = buildSignal(MODES[targetMode].id, targetQuestion);
    const base = LIMITS[targetQuestion];
    const duration = targetQuestion < 7 ? Math.max(900, base) : targetQuestion === 7 ? 1100 + Math.random() * 350 : targetQuestion === 8 ? 900 + Math.random() * 350 : 700 + Math.random() * 300;
    const payload = { label: next.label, color: next.color, shape: next.shape, expected_action: next.action };
    const { error } = await client.rpc("reaction_test_start_signal", {
      p_room_code: syncRoomCode, p_player_id: syncPlayerId, p_mode_index: targetMode,
      p_question_index: targetQuestion, p_signal_index: targetSignal,
      p_signal: payload, p_duration_ms: Math.round(duration),
    });
    if (error) { setSyncError(error.message); return; }
    setModeIndex(targetMode); setQuestionIndex(targetQuestion); setSignalIndex(targetSignal);
    setSyncSignal(next); setSyncSignalDuration(duration); setSyncResponse(null);
    setStage("syncPlaying");
  }, [syncRoomCode, syncPlayerId]);

  const submitSyncResponse = async (action: string) => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncRoomCode || !syncPlayerId || syncResponse) return;
    setSyncResponse("送出中…");
    const { data, error } = await client.rpc("reaction_test_submit_response", {
      p_room_code: syncRoomCode, p_player_id: syncPlayerId, p_action: action,
    });
    if (error) { setSyncResponse(null); setSyncError(error.message); return; }
    const result = data as { is_correct: boolean; reaction_ms: number };
    tone(result.is_correct ? 760 : 190, 0.16, result.is_correct ? "sine" : "square");
    setSyncResponse((result.is_correct ? "正確！" : "失誤！") + result.reaction_ms + " ms");
  };

  const startSyncCountdown = () => {
    setCountdown(3); setSyncError(""); tone(220, 0.08); setStage("syncCountdown");
  };

  const prepareSyncMode = async () => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncRoomCode || !syncPlayerId) return;
    const { error } = await client.rpc("reaction_test_prepare_mode", {
      p_room_code: syncRoomCode, p_player_id: syncPlayerId, p_mode_index: syncNextModeIndex,
    });
    if (error) { setSyncError(error.message); return; }
    setModeIndex(syncNextModeIndex); setQuestionIndex(0); setStage("syncRules");
  };

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client || !syncRoomCode || !syncPlayerId) return;
    let active = true;
    const channel = client.channel("reaction:" + syncRoomCode);
    const refresh = async () => {
      if (!active || syncRefreshInFlightRef.current || Date.now() - lastSyncRefreshRef.current < 250) return;
      syncRefreshInFlightRef.current = true;
      lastSyncRefreshRef.current = Date.now();
      try {
        const { data, error } = await client.rpc("reaction_test_get_state", {
          p_room_code: syncRoomCode, p_player_id: syncPlayerId,
        });
        if (error || !active) {
          if (error) {
            if (definitiveReactionRoomEnd(error)) {
              window.localStorage.removeItem("reaction-test-session");
              setSyncRoomCode(""); setSyncPlayerId(""); setSyncIsHost(false); setSyncPlayers([]);
              setSyncConnected(false); setStage("syncSetup");
              setSyncError("房主已結束房間，已返回遊戲入口。");
              return;
            }
            // A transient network failure must not destroy the player's recovery credentials.
            setSyncConnected(false);
            setSyncError("連線暫時中斷，正在自動重新連線…");
          }
          return;
        }
        setSyncError("");
        const state = data as {
          players?: SyncPlayer[]; status?: string; mode_index?: number; question_index?: number;
          signal_index?: number; signal?: { label?: string; color?: string; shape?: string; phase?: string };
          my_response?: { is_correct: boolean; reaction_ms: number } | null;
          signal_deadline_at?: string | null;
        };
        const { data: readinessData, error: readinessError } = await client.rpc("reaction_test_get_readiness", { p_room_code: syncRoomCode, p_player_id: syncPlayerId });\n        if (readinessError) throw readinessError;\n        const readyMap = new Map<string, boolean>(((readinessData as { players?: Array<{ id: string; is_ready: boolean }> })?.players ?? []).map(p => [p.id, p.is_ready]));\n        setSyncPlayers((state.players ?? []).map(p => ({ ...p, is_ready: readyMap.get(p.id) ?? true })));
        const currentStage = stageRef.current;
        if (state.status === "finished") setStage("syncFinal");
        else if (state.status === "playing") {
          if (state.signal?.phase === "rules" && currentStage !== "syncCountdown") {
            setModeIndex(state.mode_index ?? 0); setQuestionIndex(0); setStage("syncRules");
          } else if (state.signal?.label) {
            const remaining = state.signal_deadline_at ? Math.max(0, new Date(state.signal_deadline_at).getTime() - Date.now()) : 0;
            setModeIndex(state.mode_index ?? 0); setQuestionIndex(state.question_index ?? 0);
            setSignalIndex(state.signal_index ?? 0);
            setSyncSignal({ label: state.signal.label ?? "", color: state.signal.color ?? "#f5f1e9", shape: state.signal.shape, action: "" });
            setSyncSignalDuration(remaining);
            setSyncResponse(state.my_response ? (state.my_response.is_correct ? "正確！" : "失誤！") + state.my_response.reaction_ms + " ms" : null);
            setStage("syncPlaying");
          } else if (currentStage !== "syncCountdown") {
            if ((state.mode_index ?? 0) > 0 && (state.question_index ?? 0) === 0) {
              setModeIndex((state.mode_index ?? 1) - 1); setSyncNextModeIndex(state.mode_index ?? 1);
              setSyncCompletedQuestion(10); setStage("syncModeResult");
            } else if ((state.question_index ?? 0) > 0) {
              setModeIndex(state.mode_index ?? 0); setQuestionIndex(state.question_index ?? 0);
              setSyncCompletedQuestion(state.question_index ?? 1); setStage("syncReview");
            }
          }
        }
      } finally {
        syncRefreshInFlightRef.current = false;
      }
    };
    channel
      .on("broadcast", { event: "lobby_update" }, () => { void refresh(); })
      .on("broadcast", { event: "signal" }, () => { toneRef.current(560, 0.1, "square"); void refresh(); })
      .on("broadcast", { event: "question_finished" }, () => { void refresh(); })
      .on("broadcast", { event: "mode_rules" }, () => { void refresh(); })
      .on("broadcast", { event: "room_finished" }, () => { void refresh(); })
      .subscribe(status => setSyncConnected(status === "SUBSCRIBED"));
    syncChannelRef.current = channel;
    void refresh();
    const poll = window.setInterval(() => { void refresh(); }, 6000);
    return () => {
      active = false; window.clearInterval(poll); setSyncConnected(false);
      if (syncChannelRef.current === channel) syncChannelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [syncRoomCode, syncPlayerId]);

  useEffect(() => {
    if (stage !== "syncCountdown" || !syncIsHost) return;
    const timer = window.setInterval(() => setCountdown(value => {
      if (value <= 1) {
        window.clearInterval(timer);
        void startSyncSignal(modeIndex, questionIndex, 0);
        return 0;
      }
      tone(420 + (4 - value) * 100, 0.1, "triangle");
      return value - 1;
    }), 850);
    return () => window.clearInterval(timer);
  }, [stage, syncIsHost, modeIndex, questionIndex, startSyncSignal, tone]);

  useEffect(() => {
    if (stage !== "syncPlaying" || !syncIsHost || !syncSignal) return;
    const timer = window.setTimeout(async () => {
      const client = getSupabaseBrowserClient();
      if (!client || !syncRoomCode || !syncPlayerId) return;
      const { error } = await client.rpc("reaction_test_finalize_signal", {
        p_room_code: syncRoomCode, p_player_id: syncPlayerId,
      });
      if (error) { setSyncError(error.message); return; }
      if (signalIndex + 1 < SIGNAL_COUNTS[questionIndex]) {
        const nextIndex = signalIndex + 1;
        const next = buildSignal(MODES[modeIndex].id, questionIndex);
        const base = LIMITS[questionIndex];
        const duration = questionIndex < 7 ? Math.max(900, base) : questionIndex === 7 ? 1100 + Math.random() * 350 : questionIndex === 8 ? 900 + Math.random() * 350 : 700 + Math.random() * 300;
        const { error: nextError } = await client.rpc("reaction_test_start_signal", {
          p_room_code: syncRoomCode, p_player_id: syncPlayerId, p_mode_index: modeIndex,
          p_question_index: questionIndex, p_signal_index: nextIndex,
          p_signal: { label: next.label, color: next.color, shape: next.shape, expected_action: next.action },
          p_duration_ms: Math.round(duration),
        });
        if (nextError) { setSyncError(nextError.message); return; }
        setSignalIndex(nextIndex); setSyncSignal(next); setSyncSignalDuration(duration);
        setSyncResponse(null);
      } else {
        const final = modeIndex === 2 && questionIndex === 9;
        const nextMode = questionIndex === 9 ? Math.min(2, modeIndex + 1) : modeIndex;
        const nextQuestion = questionIndex === 9 ? 0 : questionIndex + 1;
        const { data, error: finishError } = await client.rpc("reaction_test_finish_question", {
          p_room_code: syncRoomCode, p_player_id: syncPlayerId,
          p_next_mode_index: nextMode, p_next_question_index: nextQuestion, p_is_final: final,
        });
        if (finishError) { setSyncError(finishError.message); return; }
        const result = data as { players?: SyncPlayer[]; completed_question_index?: number };
        setSyncPlayers(result.players ?? []);
        setSyncCompletedQuestion((result.completed_question_index ?? questionIndex) + 1);
        if (final) setStage("syncFinal");
        else if (nextMode !== modeIndex) { setSyncNextModeIndex(nextMode); setStage("syncModeResult"); }
        else setStage("syncReview");
      }
    }, syncSignalDuration);
    return () => window.clearTimeout(timer);
  }, [stage, syncIsHost, syncSignal, syncSignalDuration, signalIndex, questionIndex, modeIndex, syncRoomCode, syncPlayerId]);

  useEffect(() => {
    if (stage !== "countdown") return;
    const timer = window.setInterval(() => setCountdown(v => {
      if (v <= 1) { window.clearInterval(timer); setStage("playing"); return 0; }
      tone(420 + (4 - v) * 100, 0.1, "triangle");
      return v - 1;
    }), 850);
    return () => window.clearInterval(timer);
  }, [stage, tone]);

  useEffect(() => {
    if (stage !== "final" && stage !== "syncFinal") return;
    tone(660, 0.16, "triangle");
    const timer = window.setTimeout(() => tone(880, 0.24, "triangle"), 180);
    return () => window.clearTimeout(timer);
  }, [stage, tone]);

  useEffect(() => {
    if (!soundOn || !["countdown", "playing", "review", "syncCountdown", "syncPlaying", "syncReview"].includes(stage)) return;
    const ctx = audioRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const roots = [220, 196, 164.81];
    const scales = [[0, 4, 7, 4, 2, 4, 7, 4], [0, 3, 7, 10, 7, 3, 5, 7], [0, 3, 5, 7, 10, 7, 5, 3]];
    const bpm = [88, 108, 126][modeIndex] + questionIndex * 3;
    const beatMs = 60000 / bpm;
    let beat = 0;
    const timer = window.setInterval(() => {
      if (!audioRef.current || audioRef.current.state !== "running") return;
      const root = roots[modeIndex];
      const semitone = scales[modeIndex][beat % scales[modeIndex].length];
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = modeIndex === 2 ? "sawtooth" : "triangle";
      oscillator.frequency.value = root * Math.pow(2, semitone / 12);
      gain.gain.setValueAtTime(stage === "review" || stage === "syncReview" ? 0.0035 : modeIndex === 2 ? 0.009 : 0.012, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + beatMs / 1000 * 0.72);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + beatMs / 1000 * 0.75);
      beat += 1;
    }, beatMs);
    return () => window.clearInterval(timer);
  }, [soundOn, stage, modeIndex, questionIndex]);

  useEffect(() => {
    if (stage !== "playing") return;
    tone(560, 0.1, "square");
    const interval = questionIndex < 7 ? Math.max(650, LIMITS[questionIndex]) : questionIndex === 7 ? 850 + Math.random() * 500 : questionIndex === 8 ? 650 + Math.random() * 500 : 450 + Math.random() * 350;
    const timer = window.setTimeout(() => {
      if (signalIndex + 1 < signalCount) { setSignal(buildSignal(mode.id, questionIndex)); setSignalIndex(v => v + 1); }
      else setStage("review");
    }, interval);
    return () => window.clearTimeout(timer);
  }, [stage, signalIndex, signalCount, mode.id, questionIndex, tone]);

  const startQuestion = () => { setSignalIndex(0); setSignal(buildSignal(mode.id, questionIndex)); setCountdown(3); tone(220, 0.08); setStage("countdown"); };
  const addPlayer = () => {
    const name = newName.trim();
    if (!name || players.some(p => p.toLowerCase() === name.toLowerCase())) return;
    setPlayers(v => [...v, name]); setNewName("");
  };
  const changeError = (name: string, delta: number) => {
    setQuestionErrors(v => ({ ...v, [name]: Math.max(0, (v[name] ?? 0) + delta) }));
  };
  const confirmQuestion = () => {
    const nextTotals = { ...totalErrors };
    players.forEach(p => { nextTotals[p] = (nextTotals[p] ?? 0) + (questionErrors[p] ?? 0); });
    setTotalErrors(nextTotals);
    setQuestionErrors({});
    if (questionIndex < 9) { setQuestionIndex(v => v + 1); setStage("ready"); }
    else {
      setStage("modeResult");
    }
  };
  const nextMode = () => {
    if (modeIndex < 2) { setModeIndex(v => v + 1); setQuestionIndex(0); setQuestionErrors({}); setStage("rules"); }
    else setStage("final");
  };
  const resetGame = () => {
    setStage("welcome"); setModeIndex(0); setQuestionIndex(0); setSignalIndex(0); setSignal(null);
    setQuestionErrors({}); setTotalErrors({});
  };

  return (
    <main className="game-page reaction-page">
      <header className="game-nav"><a href="/">← 一起玩</a><span>GAME 06 / REACTION TEST</span></header>
      <section className="game-wrap reaction-wrap">
        <p className="game-eyebrow">READY · SET · REACT</p>
        <h1>反應力大考驗<span>!</span></h1>
        <p className="game-intro">看清楚、反應快。三種模式，三十道挑戰，錯誤越少越接近反應力之王。</p>

        {stage === "welcome" && <div className="game-panel">
          <div className="reaction-kicker">THE ULTIMATE REFLEX CHALLENGE</div>
          <h2>準備好測試你的反應了嗎？</h2>
          <p>每個模式 10 道題目，從單次訊號一路挑戰到連續反應。全程累積失誤，不淘汰任何人。</p>
          <div className="mode-preview">{MODES.map(m => <div className={`mode-tile ${m.tone}`} key={m.id}><small>{m.number} / MODE</small><strong>{m.title}</strong><span>{m.subtitle}</span></div>)}</div>
          <div className="play-mode-choice">
            <button className="game-primary" onClick={() => { setStage("setup"); }}>現場觀察制 <span>主持人記錄失誤 ↗</span></button>
            <button className="game-secondary sync-choice" onClick={() => { setStage("syncSetup"); }}>手機同步制 <span>每人用手機加入房間 ↗</span></button>
          </div>
          <p className="reaction-footnote">現場觀察制由主持人登記失誤；手機同步制由各玩家手機接收訊號並自動計分。</p>
        </div>}

        {stage === "syncSetup" && <div className="game-panel">
          <div className="step-label">PHONE SYNC — ROOM SETUP</div>
          <h2>建立或加入房間</h2>
          <p>每位玩家使用自己的手機。房主建立房間後，其他玩家輸入房間代碼加入。</p>
          <label htmlFor="sync-name">你的玩家暱稱</label>
          <input id="sync-name" value={syncName} onChange={e => setSyncName(e.target.value)} maxLength={20} placeholder="輸入暱稱" />
          <div className="sync-room-actions">
            <button className="game-primary" disabled={!syncName.trim()} onClick={() => void createSyncRoom()}>建立新房間 <span>↗</span></button>
            <div className="or-line"><span>或</span></div>
            <label htmlFor="sync-room">輸入房間代碼</label>
            <input id="sync-room" value={syncRoomInput} onChange={e => setSyncRoomInput(e.target.value.toUpperCase().slice(0, 8))} maxLength={8} placeholder="8 位房間代碼" />
            <button className="game-secondary" disabled={!syncName.trim() || syncRoomInput.trim().length !== 8} onClick={() => void joinSyncRoom()}>加入房間</button>
          </div>
          {syncError && <p className="sync-error">{syncError}</p>}
          <button className="text-back" onClick={() => setStage("welcome")}>← 返回選擇玩法</button>
        </div>}

        {stage === "syncLobby" && <div className="game-panel">
          <div className="step-label">PHONE SYNC — LOBBY</div>
          <div className="sync-room-code"><small>ROOM CODE</small><strong>{syncRoomCode}</strong><span>{syncConnected ? "連線已建立" : "正在連線…"}</span></div>
          <h2>{syncIsHost ? "等待玩家加入" : "已成功加入房間"}</h2>
          <p>請所有玩家確認自己的暱稱出現在名單中。最多 20 人參賽。</p>
          <div className="sync-player-list">{syncPlayers.map((p, i) => <div className="sync-player" key={p.id}><span>{String(i + 1).padStart(2, "0")}　{p.name}</span>{p.is_host && <b>HOST</b>}<small>{p.is_ready ? "已準備" : "尚未準備"}</small>{syncIsHost && !p.is_host && <button className="text-back" type="button" onClick={() => void kickSyncPlayer(p.id, p.name)}>移除</button>}</div>)}</div>
          <div className="mode-banner mint"><small>MODE 01</small><h2>眼明手快</h2><p>紅色拍手、藍色舉手、綠色蹲下、黃色摸頭；灰色保持不動。</p></div>
          <button className="sound-toggle" onClick={() => tone(420, 0.1)}>測試提示音／啟用音樂</button>
          <div className="rule-list">{mode.rules.map((r, i) => <div key={r}><span>{String(i + 1).padStart(2, "0")}</span><b>{r}</b></div>)}</div>
          {syncIsHost ? <button className="game-primary" disabled={syncPlayers.length < 2 || !syncConnected} onClick={startSyncCountdown}>玩家到齊，開始遊戲 <span>↗</span></button> : <div className="sync-waiting">等待房主開始遊戲…</div>}
          <button className="text-back" onClick={() => void leaveSyncRoom()}>離開房間</button>
          {syncError && <p className="sync-error">{syncError}</p>}
        </div>}

        {stage === "syncRules" && <div className="game-panel">
          <div className="step-label">PHONE SYNC — MODE {mode.number}</div>
          <div className={"mode-banner " + mode.tone}><small>{mode.subtitle}</small><h2>{mode.title}</h2><p>{mode.description}</p></div>
          <div className="rule-list">{mode.rules.map((r, i) => <div key={r}><span>{String(i + 1).padStart(2, "0")}</span><b>{r}</b></div>)}</div>
          <div className="reaction-meta"><span>參賽人數 <b>{syncPlayers.length} 人</b></span><span>題數 <b>10 題</b></span><span>方式 <b>手機同步</b></span></div>
          {syncIsHost ? <button className="game-primary" onClick={startSyncCountdown}>開始模式挑戰 <span>↗</span></button> : <div className="sync-waiting">請閱讀規則，等待房主開始…</div>}
          {syncError && <p className="sync-error">{syncError}</p>}
        </div>}

        {stage === "syncCountdown" && <div className="game-panel sync-countdown-panel">
          <div className="step-label">MODE {mode.number} · CHALLENGE {String(questionNumber).padStart(2, "0")} / 10</div>
          <h2>集中精神！</h2>
          <div className="countdown-preview"><span>準備倒數</span><strong>{countdown}</strong></div>
          <p>房主正在準備同步訊號，所有手機將同時收到挑戰。</p>
        </div>}

        {stage === "syncPlaying" && <div className="game-panel sync-playing-panel">
          <div className="signal-topline"><span>MODE {mode.number} · Q{String(questionNumber).padStart(2, "0")}</span><b>{signalIndex + 1} / {SIGNAL_COUNTS[questionIndex]}</b></div>
          <div className="sync-signal-stage">
            {syncSignal && <div className={"signal-card " + (mode.id === "command" ? "command-signal" : "")} style={{ background: syncSignal.color }}>
              {mode.id === "chaos" && <span className="signal-shape">{syncSignal.shape === "圓形" ? "●" : syncSignal.shape === "三角形" ? "▲" : syncSignal.shape === "正方形" ? "■" : "★"}</span>}
              <strong style={{ color: mode.id === "command" ? "#20201e" : "#fff" }}>{syncSignal.label}</strong>
              {mode.id === "chaos" && <small>{syncSignal.shape}</small>}
            </div>}
          </div>
          <p className="signal-hint">{mode.id === "color" ? "依顏色做出對應動作" : mode.id === "command" ? "只看文字指令，不要被其他線索干擾" : "同時判斷顏色與圖案"}</p>
          <div className="sync-action-grid">
            {["拍手", "舉手", "蹲下", "摸頭"].map(action => <button key={action} disabled={!!syncResponse} onClick={() => void submitSyncResponse(action)}>{action}</button>)}
          </div>
          {syncResponse && <div className={"sync-response " + (syncResponse.startsWith("正確") ? "correct" : "incorrect")}>{syncResponse}</div>}
          <button className="sound-toggle" onClick={() => setSoundOn(v => !v)}>{soundOn ? "♫ 音效與背景音樂開啟" : "♪ 音效與背景音樂關閉"}</button>
          <div className="sync-live-status">{syncConnected ? "● 同步連線中" : "○ 重新連線中"} · 訊號結束後自動進入下一步</div>
          {syncError && <p className="sync-error">{syncError}</p>}
        </div>}

        {stage === "syncReview" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — LIVE SCORE</div>
          <h2>第 {syncCompletedQuestion} 題完成</h2>
          <p>{syncIsHost ? "本題已結算，確認玩家失誤後可開始下一題。" : "本題已結束，等待房主開始下一題。"}</p>
          <div className="leaderboard">{[...syncPlayers].sort((a, b) => a.total_errors - b.total_errors).map((p, i) => <div className="leader-row" key={p.id}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p.name}</b><strong>{p.total_errors}<small> 次失誤</small></strong></div>)}</div>
          {syncIsHost ? <button className="game-primary" onClick={startSyncCountdown}>開始下一題 <span>↗</span></button> : <div className="sync-waiting">等待房主繼續…</div>}
        </div>}

        {stage === "syncModeResult" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — RESULTS</div>
          <h2>{mode.title}完成！</h2>
          <p>本模式 10 題結束，失誤越少排名越前面。</p>
          <div className="leaderboard">{[...syncPlayers].sort((a, b) => a.total_errors - b.total_errors).map((p, i) => <div className="leader-row" key={p.id}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p.name}</b><strong>{p.total_errors}<small> 次失誤</small></strong></div>)}</div>
          {syncIsHost ? <button className="game-primary" onClick={() => void prepareSyncMode()}>進入下一模式：{MODES[syncNextModeIndex].title} <span>↗</span></button> : <div className="sync-waiting">等待房主進入下一模式…</div>}
        </div>}
        {stage === "syncFinal" && <div className="game-panel final-panel">
          <div className="step-label">PHONE SYNC — FINAL RESULTS</div><div className="champion-mark">♛</div><h2>反應力之王</h2>
          <p>三種模式、三十道挑戰，失誤最少者獲勝。</p>
          <div className="leaderboard final-leaderboard">{[...syncPlayers].sort((a, b) => a.total_errors - b.total_errors).map((p, i) => <div className={"leader-row " + (i === 0 ? "champion" : "")} key={p.id}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p.name}{i === 0 ? " 👑" : ""}</b><strong>{p.total_errors}<small> 次失誤</small></strong></div>)}</div>
          <button className="game-primary" onClick={() => void leaveSyncRoom()}>返回遊戲首頁 <span>↗</span></button>
        </div>}

        {stage === "setup" && <div className="game-panel">
          <div className="step-label">01 — 玩家設定</div><h2>今天有哪些玩家？</h2><p>輸入參賽者暱稱，主持人會在每題結束後記錄各玩家的失誤次數。</p>
          <div className="setup-player-list">{players.map((p, i) => <div className="setup-player" key={p}><span><b>{String(i + 1).padStart(2, "0")}</b>{p}</span><button onClick={() => setPlayers(v => v.filter(x => x !== p))} aria-label={`移除${p}`}>×</button></div>)}</div>
          <div className="join-row"><input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && addPlayer()} placeholder="輸入玩家暱稱" maxLength={12}/><button className="game-secondary" onClick={addPlayer}>新增</button></div>
          <button className="game-primary" disabled={players.length < 1} onClick={() => setStage("rules")}>確認玩家，進入模式一 <span>↗</span></button>
        </div>}

        {stage === "rules" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — 規則說明</div>
          <div className={`mode-banner ${mode.tone}`}><small>{mode.subtitle}</small><h2>{mode.title}</h2><p>{mode.description}</p></div>
          <div className="rule-list">{mode.rules.map((r, i) => <div key={r}><span>{String(i + 1).padStart(2, "0")}</span><b>{r}</b></div>)}</div>
          <div className="reaction-meta"><span>挑戰題數 <b>10 題</b></span><span>參賽人數 <b>{players.length} 人</b></span><span>計分方式 <b>累積失誤</b></span></div>
          <button className="game-primary" onClick={() => { setQuestionIndex(0); setQuestionErrors({}); setStage("ready"); }}>我知道了，開始挑戰 <span>↗</span></button>
        </div>}

        {stage === "ready" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} · CHALLENGE {String(questionNumber).padStart(2, "0")} / 10</div>
          <div className="challenge-heading"><span>第 {questionNumber} 題</span><b>{isChain ? "連續訊號" : "單次訊號"}</b></div>
          <h2>{isChain ? `連續反應 · ${signalCount} 個訊號` : "準備接收訊號"}</h2>
          <p>{isChain ? "每個訊號出現時立即做出反應，不需要記住整串。" : "訊號出現後，依照本模式規則立刻反應。"}</p>
          <div className="reaction-meta"><span>反應時限 <b>{(LIMITS[questionIndex] / 1000).toFixed(1)} 秒</b></span><span>訊號數量 <b>{signalCount}</b></span></div>
          <button className="game-primary" onClick={startQuestion}>開始本題 <span>↗</span></button>
        </div>}

        {stage === "countdown" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} · GET READY</div>
          <h2>集中精神！</h2>
          <div className="countdown-preview"><span>準備倒數</span><strong>{countdown}</strong></div>
          <p className="signal-hint">訊號即將出現，準備好就立刻反應！</p>
        </div>}

        {stage === "playing" && <div className="game-panel signal-panel">
          <div className="signal-topline"><span>MODE {mode.number} · Q{String(questionNumber).padStart(2, "0")}</span><b>{signalIndex + 1} / {signalCount}</b></div>
          <div className="signal-stage">
            {signal && <div className={`signal-card ${mode.id === "command" ? "command-signal" : ""}`} style={{ background: signal.color }}>
              {mode.id === "chaos" && <span className="signal-shape">{signal.shape === "圓形" ? "●" : signal.shape === "三角形" ? "▲" : signal.shape === "正方形" ? "■" : "★"}</span>}
              <strong style={{ color: mode.id === "command" ? "#20201e" : "#fff" }}>{signal.label}</strong>
              {mode.id === "chaos" && <small>{signal.shape}</small>}
            </div>}
          </div>
          <div className="signal-progress"><i style={{ width: `${((signalIndex + 1) / signalCount) * 100}%` }}/></div>
          <p className="signal-hint">{mode.id === "color" ? "依顏色做出對應動作" : mode.id === "command" ? "只看文字指令，不要被其他線索干擾" : "同時判斷顏色與圖案"}</p>
          <button className="sound-toggle" onClick={() => setSoundOn(v => !v)}>{soundOn ? "♫ 音效與背景音樂開啟" : "♪ 音效與背景音樂關閉"}</button>
        </div>}

        {stage === "review" && <div className="game-panel">
          <div className="step-label">CHALLENGE {String(questionNumber).padStart(2, "0")} — 記錄失誤</div>
          <h2>這題大家表現如何？</h2><p>主持人依現場觀察，為每位玩家記錄本題失誤。每次錯誤反應或漏掉應有反應都算 1 次。</p>
          <div className="error-list">{players.map(p => <div className="error-row" key={p}><div><b>{p}</b><span>本題失誤</span></div><div className="error-counter"><button onClick={() => changeError(p, -1)} aria-label={`減少${p}失誤`}>−</button><strong>{questionErrors[p] ?? 0}</strong><button onClick={() => changeError(p, 1)} aria-label={`增加${p}失誤`}>＋</button></div></div>)}</div>
          <button className="game-primary" onClick={confirmQuestion}>{questionIndex === 9 ? "完成本模式" : "確認紀錄，下一題"} <span>↗</span></button>
          <p className="reaction-footnote">現場觀察制由主持人人工判定；網站不會假裝能透過一般瀏覽器辨識玩家的身體動作。</p>
        </div>}

        {stage === "modeResult" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — RESULTS</div><h2>{mode.title}完成！</h2><p>本模式 10 題結束，失誤越少排名越前面。</p>
          <div className="leaderboard">{sortedPlayers.map((p, i) => <div className="leader-row" key={p}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p}</b><strong>{totalErrors[p] ?? 0}<small> 次失誤</small></strong></div>)}</div>
          <button className="game-primary" onClick={nextMode}>{modeIndex < 2 ? `進入下一模式：${MODES[modeIndex + 1].title}` : "查看最終總排名"} <span>↗</span></button>
        </div>}

        {stage === "final" && <div className="game-panel final-panel">
          <div className="step-label">THE FINAL RESULT</div><div className="champion-mark">♛</div><h2>反應力之王</h2><p>三種模式、三十道挑戰，最後由累積失誤最少的人勝出。</p>
          <div className="leaderboard final-leaderboard">{sortedPlayers.map((p, i) => <div className={`leader-row ${i === 0 ? "champion" : ""}`} key={p}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p}{i === 0 ? " 👑" : ""}</b><strong>{totalErrors[p] ?? 0}<small> 次失誤</small></strong></div>)}</div>
          <button className="game-primary" onClick={resetGame}>再玩一次 <span>↻</span></button>
        </div>}
      </section>
      <footer className="reaction-footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><a href="/">返回遊戲選單 ↗</a></footer>
    </main>
  );
}
