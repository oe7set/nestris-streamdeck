import { findStation, stationName } from "../ltm/targets";
import type { ControlState } from "../ltm/types";
import type { ObsSnapshot } from "../obs/connection";
import { type Theme, theme } from "./colors";
import type { Overlay } from "./keys";
import { banner, BANNER_TOP, COLORS, key, label, text } from "./svg";

export type PlayersSettings = { scene?: string } & Record<string, string | undefined>;
export type SceneSettings = { scene?: string; title?: string; symbol?: string; color?: string };

/** Player of a station, or the station itself while no card is on it. */
export function whoIsAt(state: ControlState | null, id: string): string {
	return (state && findStation(state, id)?.player) || stationName(state, id);
}

/**
 * Common part of the OBS keys: `draw` fills the space above the strip, which
 * shows a problem or LIVE. A problem never hides the names.
 */
function obsKey(obs: ObsSnapshot, scene: string | undefined, overlay: Overlay, draw: (height: number) => string): string {
	const missing = !scene || (obs.error === null && !obs.scenes.includes(scene));
	const live = obs.error === null && obs.live === scene && !missing;
	const notice = overlay.flash ?? (missing ? "Szene?" : obs.error);
	if (notice) return key(draw(BANNER_TOP - 2) + banner(notice, COLORS.notice));
	if (!live) return key(draw(144));
	// The white line keeps the red frame visible around a red station.
	return key(
		`<rect x="9" y="9" width="126" height="106" fill="#ffffff"/>` +
			`<g transform="translate(12 12) scale(${120 / 144})">${draw(120)}</g>` +
			text("LIVE", 137, 21, "#ffffff"),
		COLORS.red,
	);
}

const field = (top: number, height: number, on: Theme): string =>
	`<rect x="0" y="${top}" width="144" height="${height}" fill="${on.background}"/>`;

/** `count` stations below each other, each on its own colour. */
export function playersKey(
	state: ControlState | null,
	obs: ObsSnapshot,
	settings: PlayersSettings,
	count: 1 | 2 | 4,
	overlay: Overlay = {},
): string {
	return obsKey(obs, settings.scene, overlay, (height) => {
		const row = height / count;
		let out = "";
		for (let i = 0; i < count; i++) {
			const on = theme(settings[`color${i + 1}`]);
			// The four-player key works without picking stations.
			const id = settings[`station${i + 1}`] || (count === 4 ? state?.stations[i]?.id : undefined);
			const name = id ? whoIsAt(state, id) : "Station?";
			const middle = row * (i + 0.5);
			out += field(row * i, row + 0.5, on);
			if (count === 1) out += label(name, middle, 36, on.text);
			else if (count === 2) out += text(name, middle + (i === 0 ? 4 : 16), 30, on.text);
			else out += text(name, middle + 8, 23, on.text, 14);
			if (i > 0) out += `<rect x="0" y="${row * i - 1}" width="144" height="2" fill="#ffffff" fill-opacity="0.6"/>`;
		}
		if (count === 2) {
			out += `<rect x="54" y="${height / 2 - 12}" width="36" height="24" rx="6" fill="#0b0f1e" stroke="#ffffff" stroke-width="2"/>`;
			out += text("vs", height / 2 + 6, 19, "#ffffff");
		}
		return out;
	});
}

export function sceneKey(obs: ObsSnapshot, settings: SceneSettings, overlay: Overlay = {}): string {
	return obsKey(obs, settings.scene, overlay, (height) => {
		const on = theme(settings.color);
		const title = settings.title?.trim() || settings.scene || "";
		if (settings.symbol !== "pause") return field(0, height, on) + label(title, height / 2, 34, on.text);
		const top = height / 2 - 40;
		const bar = (x: number): string => `<rect x="${x}" y="${top}" width="16" height="46" fill="${on.text}"/>`;
		return field(0, height, on) + bar(50) + bar(78) + text(title, height / 2 + 36, 26, on.text);
	});
}
