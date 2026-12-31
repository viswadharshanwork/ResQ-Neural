import landmarks from "./madurai-landmarks.json";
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
    city: z.string().default("sf"),
    dataset: z.string().default("sf-261226"),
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
export type City = {
  id: string;
  name: string;
  country: string;
  dataset: string;
  root: string;
  attribution: string;
  bounds: number[];
  camera: [number, number];
  left: boolean;
  speeds: number[];
  sites: Record<string, number>;
  aliases: Record<string, string[]>;
  fleet: typeof fleet;
  facilities: readonly (readonly [string, number])[];
  standardOnly: number[];
  names: string[];
  main: string;
  second: string;
  conflict: [number, number, number];
  load: number;
  heavy: number;
  cycle: number;
  unavailable: number;
  capacity: number[];
  constrained: number[];
  districts?: [number, number, string][];
};
export const sf: City = {
  id: "sf",
  name: "San Francisco",
  country: "USA",
  dataset: "sf-261226",
  root: "",
  attribution: "BBBike",
  bounds: [-4100, -3450, 3600, 3100],
  camera: [3850, 2900],
  left: false,
  speeds: [7, 10, 10, 12, 14, 16, 19, 23],
  sites,
  aliases: {},
  fleet,
  facilities,
  standardOnly: [1],
  names,
  main: "Jones Street & Ellis Street",
  second: "Union Square",
  conflict: [334, 337, 14808],
  load: 0.53,
  heavy: 0.98,
  cycle: 40,
  unavailable: 0,
  capacity: [4, 3, 6, 2],
  constrained: [0, 0, 3, 0],
};
export const madurai: City = {
  id: "mdu",
  name: "Madurai",
  country: "India",
  dataset: "mdu-261230",
  root: "/madurai",
  attribution: "Geofabrik",
  bounds: [-5609, -4867, 5609, 4978],
  camera: [4750, 3450],
  left: true,
  speeds: [6, 8, 9, 10, 11, 13, 15, 18],
  sites: Object.fromEntries(
    Object.entries(landmarks).map(([name, v]) => [name, v.node]),
  ),
  districts: Object.entries(landmarks).map(([name, p]) => [
    (p.lon - 78.126) * 109980,
    (9.91 - p.lat) * 110610,
    name,
  ]),
  aliases: {
    "Meenakshi Amman Temple": [
      "மீனாட்சி அம்மன் கோவில்",
      "மீனாட்சி அம்மன் கோயில்",
      "Meenakshi Temple",
      "Meenatchi Amman Kovil",
    ],
    "Periyar Bus Stand": [
      "பெரியார் பேருந்து நிலையம்",
      "பெரியார் பஸ் ஸ்டாண்ட்",
      "Periyar Bus Terminal",
      "Periyar Busstand",
    ],
    "Madurai Junction": [
      "மதுரை சந்திப்பு",
      "மதுரை ரயில் நிலையம்",
      "Madurai Railway Station",
    ],
    Mattuthavani: ["மாட்டுத்தாவணி", "Matuthavani", "Maattuthavani"],
    Goripalayam: ["கோரிப்பாளையம்", "Koripalayam", "Gorippalayam"],
    "Anna Nagar": ["அண்ணா நகர்", "Annanagar"],
    "KK Nagar": ["கேகே நகர்", "கே கே நகர்", "K K Nagar"],
    Tallakulam: ["தல்லாகுளம்", "Thallakulam"],
    "Albert Victor Bridge": ["ஆல்பர்ட் விக்டர் பாலம்", "AV Bridge"],
    "Kamarajar Bridge": ["காமராஜர் பாலம்", "Kamaraj Bridge"],
    Vandiyur: ["வண்டியூர்", "Vandiyoor"],
    Kalavasal: ["காளவாசல்", "Kaalavasal"],
    Sellur: ["செல்லூர்", "Selloor"],
    Palanganatham: ["பழங்காநத்தம்"],
    Arappalayam: ["ஆரப்பாளையம்", "Arapalayam"],
    Villapuram: ["வில்லாபுரம்"],
    "Ellis Nagar": ["எல்லீஸ் நகர்", "Ellisnagar"],
    Anuppanadi: ["அனுப்பானடி", "Anupanadi"],
  },
  fleet: [714, 21687, 16973, 610, 1715, 9769, 4531].map((node, i) => ({
    node,
    id: "MDU-0" + (i + 1),
    advanced: i !== 5,
    offline: i === 6,
  })),
  facilities: [
    ["Sim · Lotus Care", 5816],
    ["Sim · Hill Clinic", 2990],
    ["Sim · Jasmine Centre", 5123],
    ["Sim · Grove Medical", 8490],
  ],
  standardOnly: [1],
  main: "Meenakshi Amman Temple",
  second: "Anna Nagar",
  conflict: [182, 183, 1982],
  names: [
    "Temple road collision",
    "Temple & Anna Nagar",
    "Peak congestion",
    "Closest unit offline",
    "Temple diversion",
    "Limited beds",
    "Palmal priorities",
    "Custom scenario",
  ],
  load: 0.62,
  heavy: 0.96,
  cycle: 44,
  unavailable: 0,
  capacity: [3, 4, 5, 2],
  constrained: [0, 0, 2, 0],
};
export const cities: City[] = [sf, madurai];
export function cityFor(id: string) {
  const city = cities.find((c) => c.id === id);
  if (!city) throw Error("Unknown city");
  return city;
}
export function verifyCity(config: Config, city: City) {
  if (config.city !== city.id || config.dataset !== city.dataset)
    throw Error("Select the matching city and dataset first.");
}
export function scenario(index: number, city: City = sf): Config {
  const reports = [
    "Traffic collision at " +
      city.main +
      ". 2 people affected. Ambulance requested.",
  ];
  if (index === 1)
    reports.push("Fall at " + city.second + ". 1 person affected.");
  if (index === 6)
    reports.splice(
      0,
      1,
      "Collision at junction " + city.conflict[0] + ".",
      "Medical incident at junction " + city.conflict[0] + ".",
    );
  const offline = city.fleet.map((u) => u.offline);
  if (index === 3) offline[city.unavailable] = true;
  return {
    city: city.id,
    dataset: city.dataset,
    threshold: 2,
    index,
    seed: [42, 23, 51, 42, 42, 62, 42, 42][index],
    load: index === 2 ? city.heavy : city.load,
    cycle: city.cycle,
    closed: [],
    reports,
    capacity: [...(index === 5 ? city.constrained : city.capacity)],
    offline,
  };
}
