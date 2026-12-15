import type { ControlState, Scene, Slot } from "../src/ltm/types";

export const slot = (n: number, over: Partial<Slot> = {}): Slot => ({
	slot: n,
	group: 0,
	name: n === 0 ? "ANNA" : "BOB",
	status: "waiting",
	lives: { current: 2, max: 2 },
	match_result: null,
	player_id: n + 1,
	...over,
});

export const scene = (over: Partial<Scene> = {}): Scene => ({
	slug: "buehne",
	name: "Bühne",
	qualifying: false,
	pairs: [[0, 1]],
	groups: [{ group: 0, slots: [0, 1], round: 3, complete: false }],
	slots: [slot(0), slot(1)],
	...over,
});

export const state = (...scenes: Scene[]): ControlState => ({ next_round: "manual", seeded: true, scenes: scenes.length ? scenes : [scene()] });
