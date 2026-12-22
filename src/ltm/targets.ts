import type { ControlState, Scene, Slot, Station } from "./types";

/**
 * The round keys hold one string: `<scene>#<slot>` for the slot reset,
 * `<scene>` or `<scene>#<group>` for the next round. (A slug has no "#".)
 */
export type Item = { label: string; value: string };

export function parseTarget(value: string | undefined): { scene: string; index: number | null } | null {
	if (!value) return null;
	const [scene, index] = value.split("#");
	if (!scene) return null;
	return { scene, index: index === undefined ? null : Number(index) };
}

export const findScene = (state: ControlState, slug: string): Scene | undefined => state.scenes.find((s) => s.slug === slug);

function place(scene: Scene, slot: Slot): string {
	const pair = scene.pairs.findIndex((p) => p.includes(slot.slot));
	if (pair < 0) return `Slot ${slot.slot + 1}`;
	const side = scene.pairs[pair]![0] === slot.slot ? "links" : "rechts";
	return scene.pairs.length > 1 ? `Paar ${pair + 1} ${side}` : side;
}

function slotItem(scene: Scene, slot: Slot): Item {
	const name = slot.name ? `: ${slot.name}` : "";
	return { label: `${scene.name} – ${place(scene, slot)}${name}`, value: `${scene.slug}#${slot.slot}` };
}

export const slotItems = (state: ControlState): Item[] => state.scenes.flatMap((scene) => scene.slots.map((s) => slotItem(scene, s)));

export const roundItems = (state: ControlState): Item[] =>
	state.scenes.flatMap((scene) => [
		{ label: scene.name, value: scene.slug },
		...(scene.groups.length > 1
			? scene.groups.map((g) => ({ label: `${scene.name} – nur Paar ${g.group + 1}`, value: `${scene.slug}#${g.group}` }))
			: []),
	]);

/** `target` is how version 0.1 stored a heart key (`<scene>#<slot>`). */
export type StationSettings = { station?: string; color?: string; target?: string };

export const findStation = (state: ControlState, id: string): Station | undefined => state.stations.find((s) => s.id === id);

/** The station of a key; an old key means the station of its slot. */
export function stationId(state: ControlState | null, settings: StationSettings): string | null {
	if (settings.station) return settings.station;
	const old = parseTarget(settings.target);
	if (!old || !state) return null;
	return findScene(state, old.scene)?.slots.find((s) => s.slot === old.index)?.station_id ?? null;
}

/** "Station 1", also while NestrisLTM is away ("station-1"). */
export function stationName(state: ControlState | null, id: string): string {
	const known = state ? findStation(state, id)?.name : undefined;
	return known ?? id.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export const stationItems = (state: ControlState): Item[] =>
	state.stations.map((s) => ({ label: s.player ? `${s.name} (${s.player})` : s.name, value: s.id }));
