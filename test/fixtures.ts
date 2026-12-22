import type { ControlState, Scene, Slot, Station } from "../src/ltm/types";

export const slot = (n: number, over: Partial<Slot> = {}): Slot => ({
	slot: n,
	group: 0,
	station_id: `station-${n + 1}`,
	name: n === 0 ? "ANNA" : "BOB",
	status: "waiting",
	lives: { current: 2, max: 2 },
	match_result: null,
	player_id: n + 1,
	...over,
});

export const station = (n: number, over: Partial<Station> = {}): Station => ({
	id: `station-${n}`,
	name: `Station ${n}`,
	player: ["ANNA", "BOB", "CARA", null][n - 1] ?? null,
	lives: n <= 2 ? { current: 2, max: 2 } : null,
	match_result: null,
	...over,
});

export const stations = (first: Partial<Station> = {}): Station[] => [station(1, first), station(2), station(3), station(4)];

export const scene = (over: Partial<Scene> = {}): Scene => ({
	slug: "buehne",
	name: "Bühne",
	qualifying: false,
	pairs: [[0, 1]],
	groups: [{ group: 0, slots: [0, 1], round: 3, complete: false }],
	slots: [slot(0), slot(1)],
	...over,
});

export const state = (...scenes: Scene[]): ControlState => ({ next_round: "manual", seeded: true, stations: stations(), scenes: scenes.length ? scenes : [scene()] });

/** All texts of a key picture; names may be split into two lines. */
export const words = (svg: string): string => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]).join(" ");
