import type { ControlState, Scene, Slot } from "./types";

/**
 * Key settings hold one string: `<scene>#<slot>` for hearts and slot reset,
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

/** Players with an opponent: only they have hearts. */
export const heartItems = (state: ControlState): Item[] =>
	state.scenes.flatMap((scene) => scene.slots.filter((s) => scene.pairs.some((p) => p.includes(s.slot))).map((s) => slotItem(scene, s)));

export const slotItems = (state: ControlState): Item[] => state.scenes.flatMap((scene) => scene.slots.map((s) => slotItem(scene, s)));

export const roundItems = (state: ControlState): Item[] =>
	state.scenes.flatMap((scene) => [
		{ label: scene.name, value: scene.slug },
		...(scene.groups.length > 1
			? scene.groups.map((g) => ({ label: `${scene.name} – nur Paar ${g.group + 1}`, value: `${scene.slug}#${g.group}` }))
			: []),
	]);
