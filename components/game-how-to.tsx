"use client";

type GameHowToProps = {
  title?: string;
  description: string;
  items: { label: string; value: string }[];
  note?: string;
};

export default function GameHowTo({ title = "遊戲怎麼玩？", description, items, note }: GameHowToProps) {
  return (
    <section style={{ background: "#e9e9df", border: "1px solid #d8d8ca", borderRadius: 20, padding: "clamp(18px, 3vw, 28px)", margin: "24px 0", color: "#20201e" }}>
      <h2 style={{ fontSize: 25, fontWeight: 850, margin: "0 0 12px" }}>{title}</h2>
      <p style={{ color: "#69675f", lineHeight: 1.85, margin: "0 0 18px" }}>{description}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,210px),1fr))", gap: 10 }}>
        {items.map((item) => (
          <div key={item.label} style={{ background: "#faf9f2", borderRadius: 14, padding: "15px 16px", minWidth: 0 }}>
            <strong style={{ display: "block", color: "#777650", marginBottom: 7 }}>{item.label}</strong>
            <span style={{ display: "block", lineHeight: 1.65, color: "#49473f" }}>{item.value}</span>
          </div>
        ))}
      </div>
      {note && <p style={{ margin: "14px 0 0", fontSize: 13, lineHeight: 1.7, color: "#777168" }}>{note}</p>}
    </section>
  );
}
