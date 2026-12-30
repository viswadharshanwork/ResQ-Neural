import { z } from "zod";
export const sites = {
  "Jones Street & Ellis Street": 17482,
  "Union Square": 19062,
  "Hayes Valley": 9669,
  "Civic Center": 29484,
  "Mission Bay": 13815,
  Chinatown: 9108,
  "Polk Street": 8086,
  "Fillmore Street": 7154,
  "Financial District": 6830,
};
export const categories = [
  "Traffic collision",
  "Medical assistance",
  "Fire",
  "Fall",
] as const;
export type Category = (typeof categories)[number];
export const fleet = [2578, 10741, 13815, 6333, 648, 9108, 15519].map(
  (node, i) => ({
    id: "AMB-" + [12, 7, 24, 18, 31, 9, 16][i].toString().padStart(2, "0"),
    node,
    advanced: i !== 5,
    offline: i === 6,
  }),
);
export const facilities = [
  ["Westside Medical", 7154],
  ["Bay General", 6830],
  ["Mission Health", 2171],
  ["North Medical", 17469],
] as const;
export const names = [
  "Road traffic accident",
  "Simultaneous incidents",
  "Heavy congestion",
  "Nearest unit unavailable",
  "Road closure",
  "Limited hospital capacity",
  "Conflicting priorities",
  "Custom scenario",
];
export const configSchema = z
  .object({
    threshold: z.number().int().min(1).max(20).default(2),
    index: z.number().int().min(0).max(7),
    seed: z.number().int().min(1).max(99999),
    load: z.number().min(0.1).max(1),
    cycle: z.number().int().min(12).max(100).multipleOf(2),
    closed: z.array(z.number().int().nonnegative()).max(100),
    reports: z.array(z.string().trim().min(1).max(500)).min(1).max(12),
    capacity: z.array(z.number().int().min(0).max(20)).length(4),
    offline: z.array(z.boolean()).length(7),
  })
  .strict();
export type Config = z.infer<typeof configSchema>;
export function scenario(index: number): Config {
  const reports = [
    "Traffic collision at Jones Street & Ellis Street. 2 people affected. Ambulance requested.",
  ];
  if (index === 1) reports.push("Fall at Union Square. 1 person affected.");
  if (index === 6)
    reports.splice(
      0,
      1,
      "Collision at junction 334.",
      "Medical incident at junction 334.",
    );
  const offline = fleet.map((u) => u.offline);
  if (index === 3) offline[0] = true;
  return {
    threshold: 2,
    index,
    seed: [42, 23, 51, 42, 42, 62, 42, 42][index],
    load: index === 2 ? 0.98 : 0.53,
    cycle: 40,
    closed: [],
    reports,
    capacity: index === 5 ? [0, 0, 3, 0] : [4, 3, 6, 2],
    offline,
  };
}
