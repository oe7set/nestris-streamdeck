/** Answer of `GET /api/control/state` (NestrisLTM, `api/routes_lives.py`). */
export type Slot = {
	slot: number;
	group: number;
	name: string | null;
	status: "empty" | "waiting" | "playing" | "finished";
	/** Only when a bracket match is bound to the slot's pair. */
	lives: { current: number | null; max: number } | null;
	match_result: "won" | "lost" | null;
	player_id: number | null;
};

export type Group = { group: number; slots: number[]; round: number; complete: boolean };

export type Scene = {
	slug: string;
	name: string;
	qualifying: boolean;
	pairs: [number, number][];
	groups: Group[];
	slots: Slot[];
};

export type NextRound = "manual" | "auto";

export type ControlState = { next_round: NextRound; seeded: boolean; scenes: Scene[] };
