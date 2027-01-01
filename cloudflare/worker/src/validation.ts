export function validateDisplayName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (name.length < 1 || name.length > 20) throw new Error("Display name must be 1 to 20 characters.");
  return name;
}

export function validateRoomCapacity(value: unknown, fallback = 12): number {
  const capacity = value === undefined || value === null ? fallback : Number(value);
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 40) {
    throw new Error("Room capacity must be between 2 and 40.");
  }
  return capacity;
}

export function normalizeRoomCode(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{6}$/.test(code) && !/^[A-Z0-9]{8}$/.test(code)) {
    throw new Error("Room code format is invalid.");
  }
  return code;
}

export function nextQuestionIndex(current: number, total: number): number {
  if (!Number.isInteger(total) || total < 1 || total > 500) throw new Error("Question count is invalid.");
  return (Math.max(0, Math.trunc(current)) + 1) % total;
}
