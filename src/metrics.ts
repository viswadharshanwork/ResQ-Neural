import type { Call } from "./engine";
export function mission(c: Call, now: number) {
  const response = c.car,
    transfer = c.transfer;
  const end = c.closed ?? now;
  const meters = (response?.distance ?? 0) + (transfer?.distance ?? 0);
  return {
    response_m: response ? Math.round(response.distance) : null,
    transfer_m: transfer ? Math.round(transfer.distance) : null,
    mission_m: response ? Math.round(meters) : null,
    scene_at_s: c.arrival < 0 ? null : c.arrival,
    hospital_at_s: c.status === "Complete" ? c.closed : null,
    duration_s: response ? end - c.start : null,
    scene_s: c.arrival < 0 ? null : (c.transferStart ?? end) - c.arrival,
    transfer_s: transfer ? transfer.elapsed : null,
    total_wait_s: (response?.wait ?? 0) + (transfer?.wait ?? 0),
    unique_priorities: new Set([
      ...(response?.priority ?? []),
      ...(transfer?.priority ?? []),
    ]).size,
  };
}
export function reduction(standard: number, optimized: number) {
  return standard
    ? Math.round(((standard - optimized) * 1000) / standard) / 10
    : 0;
}
