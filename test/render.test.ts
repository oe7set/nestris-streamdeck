import { describe, expect, it } from "vitest";

import { parseTarget, roundItems, slotItems, stationId, stationItems } from "../src/ltm/targets";
import { heartsKey, nextRoundKey, resetSlotKey, roundModeKey } from "../src/render/keys";
import { THEMES } from "../src/render/colors";
import { playersKey, sceneKey } from "../src/render/obs-keys";
import { scene, slot, state, stations, words } from "./fixtures";

const ok = (s = state()) => ({ state: s, error: null });
const count = (svg: string, id: string) => svg.split(`<g id="${id}">`).length - 1;
const withLives = (current: number, max: number, over = {}) => ok({ ...state(), stations: stations({ lives: { current, max }, ...over }) });
const ONE = { station: "station-1" };

describe("hearts key", () => {
	it.each([1, 2, 3, 4])("draws %i hearts, full and empty, inside the key", (max) => {
		for (let current = 0; current <= max; current++) {
			const svg = heartsKey(withLives(current, max), ONE);
			expect([count(svg, "full"), count(svg, "empty")]).toEqual([current, max - current]);
			for (const r of svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
				const [x, y, w, h] = r.slice(1).map(Number) as [number, number, number, number];
				expect(x).toBeGreaterThanOrEqual(0);
				expect(x + w).toBeLessThanOrEqual(144);
				expect(y + h).toBeLessThanOrEqual(144);
			}
		}
	});
	it("uses a number from five hearts on", () => {
		const svg = heartsKey(withLives(5, 9), ONE);
		expect(svg).toContain(">5/9<");
		expect(count(svg, "full")).toBe(1);
	});
	it("shows the result and special cases", () => {
		expect(heartsKey(withLives(0, 2, { match_result: "lost" }), ONE)).toContain("RAUS");
		expect(heartsKey(withLives(1, 2, { match_result: "won" }), ONE)).toContain("SIEG");
		expect(heartsKey(ok({ ...state(), seeded: false }), { station: "station-3" })).toContain("QUALI");
		expect(heartsKey(ok(), { station: "station-3" })).toContain("kein Match");
		expect(heartsKey(ok(), {})).toContain("Station?");
		expect(words(heartsKey(ok(), { station: "station-4" }))).toContain("Station 4");
		expect(heartsKey(ok(), { target: "buehne#0" })).toContain("ANNA"); // version 0.1
	});
	it("keeps the last picture when the connection is lost", () => {
		const svg = heartsKey({ state: state(), error: "offline" }, ONE);
		expect(svg).toContain("ANNA");
		expect(svg).toContain("offline");
		expect(heartsKey({ state: null, error: "Token?" }, ONE)).toContain("Token?");
	});
	it("escapes and shortens names", () => {
		const svg = heartsKey(withLives(1, 2, { player: "<A&B> mit einem viel zu langen Namen" }), ONE);
		expect(svg).toContain("&lt;A&amp;B&gt;");
		expect(svg).toContain("…");
	});
});

describe("OBS keys", () => {
	const obs = (live: string | null, error: string | null = null) => ({ scenes: ["A", "B"], live, error });
	const luminance = (hex: string): number => {
		const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
	};
	it.each(Object.entries(THEMES))("text is readable on %s", (_, { background, text, muted }) => {
		for (const color of [text, muted]) {
			const [hi, lo] = [luminance(color), luminance(background)].sort((a, b) => b - a) as [number, number];
			expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThan(4.5);
		}
	});
	it("one, two and four players", () => {
		expect(playersKey(state(), obs("B"), { scene: "A", station1: "station-1" }, 1)).toContain("ANNA");
		const duel = playersKey(state(), obs("B"), { scene: "A", station1: "station-2", station2: "station-4", color2: "yellow" }, 2);
		for (const part of ["BOB", "Station 4", ">vs<", "#facc15"]) expect(duel).toContain(part);
		const four = playersKey(state(), obs("B"), { scene: "A" }, 4);
		for (const part of ["ANNA", "BOB", "CARA", "Station 4"]) expect(four).toContain(part);
		expect(playersKey(state(), obs("B"), { scene: "A" }, 1)).toContain("Station?");
	});
	it("works without NestrisLTM", () => {
		expect(words(playersKey(null, obs("A"), { scene: "A", station1: "station-1" }, 1))).toContain("Station 1");
	});
	it("live, missing scene and no OBS", () => {
		expect(sceneKey(obs("A"), { scene: "A", title: "PAUSE" })).toContain("LIVE");
		expect(sceneKey(obs("B"), { scene: "A" })).not.toContain("LIVE");
		expect(sceneKey(obs("B"), { scene: "C" })).toContain("Szene?");
		expect(sceneKey(obs("B"), {})).toContain("Szene?");
		expect(sceneKey(obs(null, "OBS aus"), { scene: "A" })).toContain("OBS aus");
	});
});

describe("other keys", () => {
	const two = scene({
		pairs: [[0, 1], [2, 3]],
		groups: [
			{ group: 0, slots: [0, 1], round: 3, complete: true },
			{ group: 1, slots: [2, 3], round: 5, complete: false },
		],
		slots: [slot(0), slot(1), slot(2, { group: 1, status: "playing" }), slot(3, { group: 1 })],
	});
	it("next round: all pairs or one", () => {
		expect(nextRoundKey(ok(state(two)), "buehne")).toContain("3 · 5");
		expect(nextRoundKey(ok(state(two)), "buehne")).toContain("läuft");
		expect(nextRoundKey(ok(state(two)), "buehne#0")).toContain("weiter");
		expect(nextRoundKey(ok(state(two)), "buehne#7")).toContain("Szene?");
		expect(nextRoundKey(ok(state(two)), "buehne", { confirm: true })).toContain("Sicher?");
	});
	it("reset slot and round mode", () => {
		expect(resetSlotKey(ok(state(two)), "buehne#2")).toContain("spielt");
		expect(resetSlotKey(ok(state(two)), "buehne#2", { confirm: true })).toContain("Sicher?");
		expect(roundModeKey(ok())).toContain("MANUELL");
		expect(roundModeKey(ok({ ...state(), next_round: "auto" }))).toContain("AUTO");
	});
	it("lists for the settings", () => {
		expect(stationItems(state())[0]).toEqual({ label: "Station 1 (ANNA)", value: "station-1" });
		expect(stationId(state(), { target: "buehne#1" })).toBe("station-2");
		expect(stationId(state(), { target: "weg#1" })).toBeNull();
		expect(slotItems(state(scene({ pairs: [] })))[1]!.label).toBe("Bühne – Slot 2: BOB");
		expect(roundItems(state(two)).map((i) => i.value)).toEqual(["buehne", "buehne#0", "buehne#1"]);
		expect(parseTarget("a#2")).toEqual({ scene: "a", index: 2 });
		expect(parseTarget("a")).toEqual({ scene: "a", index: null });
		expect(parseTarget("")).toBeNull();
	});
});
