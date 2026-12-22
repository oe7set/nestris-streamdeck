import type { Snapshot } from "../ltm/store";
import { findScene, findStation, parseTarget, stationId, stationName, type StationSettings } from "../ltm/targets";
import type { ControlState, Group, Scene, Slot } from "../ltm/types";
import { type Theme, theme } from "./colors";
import { banner, COLORS, heart, HEART_H, HEART_W, key, label, text } from "./svg";

/** What a key shows besides the server's state. */
export type Overlay = { confirm?: boolean; flash?: string | null };

const problem = (message: string): string => text("!", 66, 54, COLORS.red) + text(message, 108, 24);

/**
 * Frame of every key: problems first. With a known state a lost connection
 * darkens the last picture instead of hiding it.
 */
function frame(snapshot: Snapshot, overlay: Overlay, draw: (state: ControlState) => string, on: Theme = theme(undefined)): string {
	if (!snapshot.state) return key(snapshot.error ? problem(snapshot.error) : text("…", 84, 48, COLORS.muted));
	let body = draw(snapshot.state);
	if (snapshot.error) {
		body += `<rect width="144" height="144" fill="#000000" fill-opacity="0.65"/>${banner(snapshot.error, COLORS.notice)}`;
	} else if (overlay.flash) {
		body += banner(overlay.flash, COLORS.notice);
	}
	return key(body, on.background);
}

function withSlot(state: ControlState, target: string | undefined, draw: (scene: Scene, slot: Slot) => string): string {
	const t = parseTarget(target);
	if (!t) return problem("Spieler?");
	const scene = findScene(state, t.scene);
	const slot = scene?.slots.find((s) => s.slot === t.index);
	return scene && slot ? draw(scene, slot) : problem("Szene?");
}

/** 1-3 hearts in a row, 4 as 2 x 2, from 5 on one heart with a number. */
function hearts(current: number, max: number, on: Theme): string {
	if (max > 4) return heart(39, 44, 6, current > 0, on) + text(`${current}/${max}`, 84, 28, "#ffffff");
	const columns = max === 4 ? 2 : max;
	const px = max <= 2 ? 6 : max === 3 ? 4 : 3;
	const gap = max === 3 ? 4 : 6;
	const rows = Math.ceil(max / columns);
	const left = (144 - columns * HEART_W * px - (columns - 1) * gap) / 2;
	const top = 76 - (rows * HEART_H * px + (rows - 1) * gap) / 2;
	let out = "";
	for (let i = 0; i < max; i++) {
		const x = left + (i % columns) * (HEART_W * px + gap);
		const y = top + Math.floor(i / columns) * (HEART_H * px + gap);
		out += heart(x, y, px, i < current, on);
	}
	return out;
}

/** Hearts of the player at a station; without a card just the station. */
export function heartsKey(snapshot: Snapshot, settings: StationSettings, overlay: Overlay = {}): string {
	const on = theme(settings.color);
	return frame(
		snapshot,
		overlay,
		(state) => {
			const id = stationId(state, settings);
			if (!id) return problem("Station?");
			const station = findStation(state, id);
			if (!station?.player) return label(stationName(state, id), 72, 34, on.text);
			const name = text(station.player, 32, 28, on.text);
			if (!station.lives) return name + text(state.seeded ? "kein Match" : "QUALI", 90, 26, on.muted);
			const body = name + hearts(station.lives.current ?? 0, station.lives.max, on);
			if (station.match_result === "won") return body + banner("SIEG", COLORS.gold, "#000000");
			if (station.match_result === "lost") return body + banner("RAUS", COLORS.red);
			return body;
		},
		on,
	);
}

/** Groups a "next round" key acts on (all of the scene or one pair). */
export function roundGroups(scene: Scene, index: number | null): Group[] {
	return index === null ? scene.groups : scene.groups.filter((g) => g.group === index);
}

export function isPlaying(scene: Scene, groups: Group[]): boolean {
	return scene.slots.some((s) => s.status === "playing" && groups.some((g) => g.group === s.group));
}

export function nextRoundKey(snapshot: Snapshot, target: string | undefined, overlay: Overlay = {}): string {
	return frame(snapshot, overlay, (state) => {
		const t = parseTarget(target);
		const scene = t ? findScene(state, t.scene) : undefined;
		const groups = scene && t ? roundGroups(scene, t.index) : [];
		if (!t || !scene || groups.length === 0) return problem("Szene?");
		const title = t.index === null ? scene.name : `${scene.name} P${t.index + 1}`;
		const head = text(title, 30, 24, COLORS.muted);
		if (scene.qualifying) return head + text("QUALI", 92, 32, COLORS.muted);
		if (overlay.confirm) return head + text("Sicher?", 82, 36, COLORS.gold) + banner("Spiel läuft", COLORS.red);
		const body = head + text("Runde", 58, 22) + text(groups.map((g) => g.round).join(" · "), 104, 46);
		if (groups.every((g) => g.complete)) return body + banner("weiter", COLORS.green);
		return body + banner(isPlaying(scene, groups) ? "läuft" : "wartet", COLORS.neutral);
	});
}

const STATUS: Record<Slot["status"], [string, string]> = {
	empty: ["keine Station", COLORS.neutral],
	waiting: ["wartet", COLORS.neutral],
	playing: ["spielt", COLORS.blue],
	finished: ["fertig", COLORS.green],
};

export function resetSlotKey(snapshot: Snapshot, target: string | undefined, overlay: Overlay = {}): string {
	return frame(snapshot, overlay, (state) =>
		withSlot(state, target, (_scene, slot) => {
			const name = text(slot.name ?? "–", 32, 28);
			if (overlay.confirm) return name + text("Sicher?", 82, 36, COLORS.gold) + banner("zurücksetzen", COLORS.red);
			const [label, color] = STATUS[slot.status];
			return name + text("Reset", 84, 36, COLORS.muted) + banner(label, color);
		}),
	);
}

export function roundModeKey(snapshot: Snapshot, overlay: Overlay = {}): string {
	return frame(snapshot, overlay, (state) => {
		const auto = state.next_round === "auto";
		return (
			text("Nächste", 30, 22, COLORS.muted) +
			text("Runde", 56, 22, COLORS.muted) +
			text(auto ? "AUTO" : "MANUELL", 98, 34) +
			banner(auto ? "von selbst" : "per Taste", auto ? COLORS.green : COLORS.neutral)
		);
	});
}
