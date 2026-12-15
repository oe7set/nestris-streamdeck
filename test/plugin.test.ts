import http from "node:http";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { FakeDeck } from "./deck";
import { scene, slot, state } from "./fixtures";

// The built plugin between a fake Stream Deck and a fake NestrisLTM.
const requests: string[] = [];
let lives = 2;
let round = 3;
let status: "playing" | "finished" = "playing";
let mode: "manual" | "auto" = "manual";
let ltm: http.Server;
let deck: FakeDeck;

const image = (key: string) => deck.images.get(key) ?? "";
const full = (key: string) => image(key).split('id="full"').length - 1;
const until = (check: () => void) => vi.waitFor(check, { timeout: 4000, interval: 20 });

beforeAll(async () => {
	ltm = http.createServer((req, res) => {
		let body = "";
		req.on("data", (d) => (body += d));
		req.on("end", () => {
			if (req.headers.authorization !== "Bearer geheim") return void res.writeHead(401).end("{}");
			const line = `${req.method} ${req.url}`;
			if (req.method !== "GET") requests.push(line);
			if (line.endsWith("/lives/cycle")) lives = lives <= 0 ? 2 : lives - 1;
			if (line.endsWith("/lives/undo")) lives = 2;
			if (line.endsWith("/rounds")) round++;
			if (line.startsWith("PUT")) mode = JSON.parse(body).next_round;
			const s = state(scene({ slots: [slot(0, { lives: { current: lives, max: 2 }, status }), slot(1)], groups: [{ group: 0, slots: [0, 1], round, complete: false }] }));
			res.end(JSON.stringify({ ...s, next_round: mode }));
		});
	});
	await new Promise<void>((resolve) => ltm.listen(0, "127.0.0.1", resolve));
	const { port } = ltm.address() as { port: number };
	deck = await FakeDeck.start({ host: `127.0.0.1:${port}`, token: "geheim" });
	deck.key("willAppear", "hearts", "H", "buehne#0");
	deck.key("willAppear", "nextround", "R", "buehne");
	deck.key("willAppear", "resetslot", "S", "buehne#0");
	deck.key("willAppear", "roundmode", "M");
}, 15000);

afterAll(async () => {
	await deck?.stop();
	ltm?.close();
});

it("shows and cycles the hearts, long press undoes", async () => {
	await until(() => expect(full("H")).toBe(2));
	for (const expected of [1, 0, 2, 1]) {
		await deck.press("hearts", "H");
		await until(() => expect(full("H")).toBe(expected));
	}
	await deck.press("hearts", "H", 750);
	await until(() => expect(full("H")).toBe(2));
	expect(requests.filter((r) => r.endsWith("cycle")).length).toBe(4);
	expect(requests.at(-1)).toBe("POST /api/control/scenes/buehne/slots/0/lives/undo");
});

it("follows changes made elsewhere", async () => {
	lives = 1;
	await until(() => expect(full("H")).toBe(1));
});

it("asks before ending a running round", async () => {
	await deck.press("nextround", "R");
	await until(() => expect(image("R")).toContain("Sicher?"));
	expect(round).toBe(3);
	await deck.press("nextround", "R");
	await until(() => expect(image("R")).toContain(">4<"));
	status = "finished";
	await until(() => expect(image("R")).toContain("wartet"));
	await deck.press("nextround", "R");
	await until(() => expect(image("R")).toContain(">5<"));
});

it("resets a slot after a second press", async () => {
	const path = "POST /api/control/scenes/buehne/slots/0/reset";
	await deck.press("resetslot", "S");
	await until(() => expect(image("S")).toContain("Sicher?"));
	expect(requests).not.toContain(path);
	await deck.press("resetslot", "S");
	await until(() => expect(requests).toContain(path));
});

it("switches the round mode", async () => {
	await deck.press("roundmode", "M");
	await until(() => expect(image("M")).toContain("AUTO"));
});

it("fills the list of the settings page", async () => {
	const base = { action: "at.retroverse.nestrisltm.hearts", context: "H", device: "deck" };
	deck.send({ event: "propertyInspectorDidAppear", ...base });
	deck.send({ event: "sendToPlugin", ...base, payload: { event: "hearts" } });
	await until(() => expect(deck.toInspector.at(-1)?.items[0]).toEqual({ label: "Bühne – links: ANNA", value: "buehne#0" }));
});

it("reports a wrong token and a lost server, then recovers", async () => {
	const { port } = ltm.address() as { port: number };
	deck.globalSettings({ host: `127.0.0.1:${port}`, token: "falsch" });
	await until(() => expect(image("H")).toContain("Token?"));
	deck.globalSettings({ host: `127.0.0.1:${port}`, token: "geheim" });
	await until(() => expect(full("H")).toBe(1));
	ltm.closeAllConnections();
	await new Promise((resolve) => ltm.close(resolve));
	await until(() => expect(image("H")).toContain("offline"));
	expect(image("H")).toContain("ANNA");
	const before = deck.alerts.length;
	await deck.press("hearts", "H");
	await until(() => expect(deck.alerts.length).toBe(before + 1));
	await new Promise<void>((resolve) => ltm.listen(port, "127.0.0.1", resolve));
	await until(() => expect(image("H")).not.toContain("offline"));
}, 15000);
