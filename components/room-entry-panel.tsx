"use client";

export default function RoomEntryPanel({
  name,
  onNameChange,
  roomCode,
  onRoomCodeChange,
  roomCodeLength = 6,
  busy = false,
  onCreate,
  onJoin,
  notice,
  title = "建立或加入房間",
  description = "輸入暱稱後建立房間，或輸入朋友分享的房間代碼加入。",
  createLabel = "建立房間",
  joinLabel = "加入房間",
}: {
  name: string;
  onNameChange: (value: string) => void;
  roomCode: string;
  onRoomCodeChange: (value: string) => void;
  roomCodeLength?: number;
  busy?: boolean;
  onCreate: () => void;
  onJoin: () => void;
  notice?: string;
  title?: string;
  description?: string;
  createLabel?: string;
  joinLabel?: string;
}) {
  return (
    <section className="game-panel room-entry-panel">
      <div className="step-label">MULTIPLAYER ROOM · 多人房間</div>
      <h2>{title}</h2>
      <p>{description}</p>
      <label>你的暱稱<input value={name} onChange={event => onNameChange(event.target.value)} maxLength={20} placeholder="輸入暱稱" /></label>
      <button type="button" className="game-primary" disabled={busy || !name.trim()} onClick={onCreate}>{createLabel} <span>↗</span></button>
      <div className="or-line"><span>或</span></div>
      <label>房間代碼</label>
      <div className="join-row">
        <input value={roomCode} onChange={event => onRoomCodeChange(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, roomCodeLength))} maxLength={roomCodeLength} placeholder={`輸入${roomCodeLength} 位房間代碼`} />
        <button type="button" className="game-secondary" disabled={busy || !name.trim() || roomCode.trim().length < roomCodeLength} onClick={onJoin}>{joinLabel}</button>
      </div>
      {notice && <p className="game-notice">{notice}</p>}
    </section>
  );
}
