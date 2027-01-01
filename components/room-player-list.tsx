export type RoomPlayerListItem = {
  id: string;
  name: string;
  isHost?: boolean;
  isConnected?: boolean;
  meta?: string;
};

export default function RoomPlayerList({
  players,
  maxPlayers,
  title = "玩家名單",
}: {
  players: RoomPlayerListItem[];
  maxPlayers?: number;
  title?: string;
}) {
  return (
    <section className="room-player-section" aria-label={title}>
      <div className="room-player-heading">
        <strong>{title}</strong>
        {typeof maxPlayers === "number" && <span>{players.length} / {maxPlayers} 人</span>}
        {typeof maxPlayers !== "number" && <span>{players.length} 位玩家</span>}
      </div>
      <div className="room-player-list">
        {players.map(player => (
          <div className="room-player-chip" key={player.id}>
            <span>{player.name}</span>
            <small>{player.isHost ? "房主" : "玩家"}{player.meta ? ` · ${player.meta}` : ""}{typeof player.isConnected === "boolean" ? ` · ${player.isConnected ? "在線" : "離線"}` : ""}</small>
          </div>
        ))}
      </div>
    </section>
  );
}
