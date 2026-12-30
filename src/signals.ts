import type { View } from "./worker";
import { normal } from "./motion";
export const keyColors = {
  EW: "#78bcff",
  NS: "#a4b8d3",
  Clearance: "#f6b447",
  Requested: "#ff9364",
  Granted: "#36efae",
  Restoring: "#ffc855",
  Restored: "#c9aeff",
};
export function signalState(
  v: Pick<View, "time" | "config" | "lights" | "restored">,
  node: number,
) {
  const l = v.lights[node];
  const phase = l?.phase ?? normal(node, v.time, v.config);
  const direction = phase === -1 ? "Stop" : phase ? "NS" : "EW";
  const state = l
    ? !l.owner
      ? "Restoring"
      : phase < 0
        ? "Requested"
        : "Granted"
    : v.restored[node] !== undefined
      ? "Restored"
      : phase === -1
        ? "Clearance"
        : phase
          ? "NS"
          : "EW";
  return { direction, state, color: keyColors[state], conflict: l?.conflict };
}
