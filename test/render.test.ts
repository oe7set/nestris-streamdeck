import { describe, expect, it } from "vitest";

import { heartItems, parseTarget, roundItems, slotItems } from "../src/ltm/targets";
import { heartsKey, nextRoundKey, resetSlotKey, roundModeKey } from "../src/render/keys";
import { scene, slot, state } from "./fixtures";

const ok = (s = state()) => ({ state: s, error: null });
const count = (svg: string, id: string) => svg.split(`<g id="${id}">`).length - 1;
const withLives = (current: number, max: number, over = {}) => ok(state(scene({ slots: [slot(0, { lives: { current, max }, ...over }), slot(1)] })));

describe("hearts key", () => {
	it.each([1, 2, 3, 4])("draws %i hearts, full and empty, inside the key", (max) => {
		for (let current = 0; current <= max; current++) {
			const svg = heartsKey(withLives(current, max), "buehne#0");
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
		const svg = heartsKey(withLives(5, 9), "buehne#0");
		expect(svg).toContain(">5/9<");
		expect(count(svg, "full")).toBe(1);
	});
	it("shows the result and special cases", () => {
		expect(heartsKey(withLives(0, 2, { match_result: "lost" }), "buehne#0")).toContain("RAUS");
		expect(heartsKey(withLives(1, 2, { match_result: "won" }), "buehne#0")).toContain("SIEG");
		expect(heartsKey(ok(state(scene({ qualifying: true }))), "buehne#0")).toContain("QUALI");
		expect(heartsKey(ok(state(scene({ slots: [slot(0, { lives: null })] }))), "buehne#0")).toContain("kein Match");
		expect(heartsKey(ok(), undefined)).toContain("Spieler?");
		expect(heartsKey(ok(), "weg#0")).toContain("Szene?");
	});
	it("keeps the last picture when the connection is lost", () => {
		const svg = heartsKey({ state: state(), error: "offline" }, "buehne#0");
		expect(svg).toContain("ANNA");
		expect(svg).toContain("offline");
		expect(heartsKey({ state: null, error: "Token?" }, "buehne#0")).toContain("Token?");
	});
	it("escapes and shortens names", () => {
		const svg = heartsKey(withLives(1, 2, { name: "<A&B> mit einem viel zu langen Namen" }), "buehne#0");
		expect(svg).toContain("&lt;A&amp;B&gt;");
		expect(svg).toContain("…");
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
		expect(heartItems(state())[0]).toEqual({ label: "Bühne – links: ANNA", value: "buehne#0" });
		expect(heartItems(state(scene({ pairs: [] })))).toEqual([]);
		expect(slotItems(state(scene({ pairs: [] })))[1]!.label).toBe("Bühne – Slot 2: BOB");
		expect(roundItems(state(two)).map((i) => i.value)).toEqual(["buehne", "buehne#0", "buehne#1"]);
		expect(parseTarget("a#2")).toEqual({ scene: "a", index: 2 });
		expect(parseTarget("a")).toEqual({ scene: "a", index: null });
		expect(parseTarget("")).toBeNull();
	});
});
