"use client";

import type { ReactNode } from "react";
import RoomInviteActions from "@/components/room-invite-actions";
import RoomPlayerList from "@/components/room-player-list";

export type RoomLobbyPlayer = {
  id: string;
  name: string;
  isHost: boolean;
  isConnected?: boolean;
  meta?: string;
};

export default function RoomLobbyPanel({
  roomCode,
  players,
  maxPlayers,
  isHost,
  status,
  notice,
  onNotice,
  children,
}: {
  roomCode: string;
  players: RoomLobbyPlayer[];
  maxPlayers: number;
  isHost: boolean;
  status?: string;
  notice?: string;
  onNotice: (value: string) => void;
  children?: ReactNode;
}) {
  return (
    <section className="game-panel room-lobby-panel">
      <div className="room-lobby-heading">
        <div>
          <div className="step-label">ROOM LOBBY · 房間大廳</div>
          <h2>{status ?? "房間已建立，等待玩家加入"}</h2>
        </div>
        <span className={isHost ? "room-role room-role-host" : "room-role"}>{isHost ? "房主" : "已加入"}</span>
      </div>
      <RoomInviteActions roomCode={roomCode} onNotice={onNotice} />
      <div className="room-lobby-count">{players.length} / {maxPlayers} 位玩家</div>
      <RoomPlayerList players={players} maxPlayers={maxPlayers} />
      {notice && <p className="game-notice">{notice}</p>}
      {children}
    </section>
  );
}
