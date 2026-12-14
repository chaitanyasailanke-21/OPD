export function createVisitCode(): string {
  const time = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `OPD-${time}${random}`;
}

export function createArrivalTimestamp(): string {
  return new Date().toISOString();
}
