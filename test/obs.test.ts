import http from "node:http";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { FakeDeck } from "./deck";
import { state } from "./fixtures";
import { FakeObs } from "./obs";

// The OBS keys of the built plugin against a fake OBS.
let ltm: http.Server;
let deck: FakeDeck;
const obs = new FakeObs();

const image = (key: string) => deck.images.get(key) ?? "";
const until = (check: () => void) => vi.waitFor(check, { timeout: 4000, interval: 20 });

beforeAll(async () => {
	ltm = http.createServer((_, res) => void res.end(JSON.stringify(state())));
	await new Promise<void>((resolve) => ltm.listen(0, "127.0.0.1", resolve));
	await obs.start();
	obs.config({ server_enabled: false });
	const { port } = ltm.address() as { port: number };
	deck = await FakeDeck.start({ host: `127.0.0.1:${port}`, token: "geheim" }, { NESTRIS_OBS_WEBSOCKET_CONFIG: obs.file });
}, 15000);

afterAll(async () => {
	await deck?.stop();
	ltm?.close();
	await obs.stop();
});

it("switches OBS scenes and shows who plays there", async () => {
	deck.key("willAppear", "obsplayer", "O1", { scene: "Player 1", station1: "station-1", color1: "red" });
	deck.key("willAppear", "obsduel", "O2", { scene: "1vs2", station1: "station-1", station2: "station-4", color1: "blue", color2: "yellow" });
	deck.key("willAppear", "obsfour", "O4", { scene: "ALL 4" });
	deck.key("willAppear", "obsscene", "OP", { scene: "Szene Pause", title: "PAUSE", symbol: "pause" });
	await until(() => expect(image("O1")).toContain("WebSocket aus"));
	expect(image("O1")).toContain("ANNA");
	obs.config(); // switched on in OBS: noticed without a restart
	await vi.waitFor(() => expect(image("OP")).toContain("LIVE"), { timeout: 5000 });
	expect(image("O2")).toContain("ANNA");
	expect(image("O2")).toContain("Station 4");
	expect(image("O4")).toContain("CARA");
	expect(obs.clients).toBe(1);

	await deck.press("obsplayer", "O1");
	await until(() => expect(image("O1")).toContain("LIVE"));
	expect(obs.switched).toEqual(["Player 1"]);
	expect(image("OP")).not.toContain("LIVE");
	obs.show("1vs2"); // by hand in OBS
	await until(() => expect(image("O2")).toContain("LIVE"));
	expect(image("O1")).not.toContain("LIVE");
}, 15000);

it("lists stations and OBS scenes for the settings", async () => {
	const base = { action: "at.retroverse.nestrisltm.obsplayer", context: "O1", device: "deck" };
	deck.send({ event: "propertyInspectorDidAppear", ...base });
	deck.send({ event: "sendToPlugin", ...base, payload: { event: "obsscenes" } });
	await until(() => expect(deck.toInspector.at(-1)?.items.map((i: any) => i.value)).toEqual(["Player 1", "1vs2", "ALL 4", "Szene Pause"]));
	deck.send({ event: "sendToPlugin", ...base, payload: { event: "stations" } });
	await until(() => expect(deck.toInspector.at(-1)?.items.map((i: any) => i.label)).toEqual(["Station 1 (ANNA)", "Station 2 (BOB)", "Station 3 (CARA)", "Station 4"]));
});

it("notices a renamed scene, a closed OBS and a wrong password", async () => {
	obs.rename("Player 1", "Spieler 1");
	await until(() => expect(image("O1")).toContain("Szene?"));
	const alerts = deck.alerts.length;
	await deck.press("obsplayer", "O1");
	await until(() => expect(deck.alerts.length).toBe(alerts + 1));
	obs.rename("Spieler 1", "Player 1");
	await until(() => expect(image("O1")).not.toContain("Szene?"));

	await obs.stop();
	await until(() => expect(image("O1")).toContain("OBS aus"));
	await deck.press("obsplayer", "O1");
	await until(() => expect(deck.alerts.length).toBe(alerts + 2));
	obs.config({ server_password: "falsch" });
	await obs.start();
	await vi.waitFor(() => expect(image("O1")).toContain("OBS Passwort"), { timeout: 5000 });
	obs.config();
	await vi.waitFor(() => expect(image("O2")).toContain("LIVE"), { timeout: 5000 });
}, 20000);

it("leaves OBS when no key needs it", async () => {
	for (const [a, k] of [["obsplayer", "O1"], ["obsduel", "O2"], ["obsfour", "O4"], ["obsscene", "OP"]] as const) deck.key("willDisappear", a, k);
	await until(() => expect(obs.clients).toBe(0));
});
