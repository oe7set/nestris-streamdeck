import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LtmClient, LtmError, normalizeHost } from "../src/ltm/client";
import { POLL_MS, Store } from "../src/ltm/store";
import type { ControlState } from "../src/ltm/types";
import { Confirm, CONFIRM_MS, LONG_PRESS_MS, Press } from "../src/press";
import { state } from "./fixtures";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("Press", () => {
	it("short fires on release, long while held and only once", () => {
		const short = vi.fn();
		const long = vi.fn();
		const press = new Press(short, long);
		press.keyDown();
		vi.advanceTimersByTime(LONG_PRESS_MS - 1);
		press.keyUp();
		expect([short.mock.calls.length, long.mock.calls.length]).toEqual([1, 0]);
		press.keyDown();
		vi.advanceTimersByTime(LONG_PRESS_MS);
		expect(long).toHaveBeenCalledTimes(1);
		press.keyUp();
		expect(short).toHaveBeenCalledTimes(1);
	});
	it("without a long action every press is short", () => {
		const short = vi.fn();
		const press = new Press(short);
		press.keyDown();
		vi.advanceTimersByTime(5000);
		press.keyUp();
		expect(short).toHaveBeenCalledTimes(1);
	});
});

describe("Confirm", () => {
	it("needs a second press on the same subject in time", () => {
		const changed = vi.fn();
		const confirm = new Confirm(changed);
		expect(confirm.ask("3")).toBe(false);
		expect(confirm.ask("3")).toBe(true);
		expect(confirm.ask("3")).toBe(false);
		expect(confirm.ask("4")).toBe(false); // the round moved on
		vi.advanceTimersByTime(CONFIRM_MS);
		expect(confirm.pending).toBe(false);
		expect(changed).toHaveBeenCalledTimes(1);
		expect(confirm.ask("4")).toBe(false);
	});
});

describe("Store", () => {
	it("polls once for all keys and stops without keys", async () => {
		const load = vi.fn(async () => state());
		const store = new Store(load);
		const off = [store.subscribe(() => {}), store.subscribe(() => {})];
		await vi.advanceTimersByTimeAsync(POLL_MS * 3);
		expect(load).toHaveBeenCalledTimes(4);
		off.forEach((f) => f());
		await vi.advanceTimersByTimeAsync(POLL_MS * 3);
		expect(load).toHaveBeenCalledTimes(4);
	});
	it("keeps the state on errors and drops overtaken answers", async () => {
		const answers: ((s: ControlState) => void)[] = [];
		const store = new Store(() => new Promise((resolve) => answers.push(resolve)));
		store.subscribe(() => {});
		const second = store.refresh();
		answers[1]!({ ...state(), next_round: "auto" });
		await second;
		answers[0]!(state());
		await vi.advanceTimersByTimeAsync(0);
		expect(store.snapshot.state?.next_round).toBe("auto");

		const failing = new Store(vi.fn().mockResolvedValueOnce(state()).mockRejectedValue(new LtmError("offline")));
		await failing.refresh();
		await failing.refresh();
		expect(failing.snapshot.error).toBe("offline");
		expect(failing.snapshot.state).not.toBeNull();
	});
});

describe("LtmClient", () => {
	const client = new LtmClient(() => ({ host: "10.0.0.1:7990/", token: " t " }));
	const answer = (status: number, body = "{}") => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));
	it.each([
		[401, "Token?"],
		[403, "Token?"],
		[404, "LTM zu alt"],
		[503, "Datenbank?"],
		[500, "HTTP 500"],
	])("state: %i -> %s", async (status, text) => {
		answer(status);
		await expect(client.state()).rejects.toMatchObject({ text });
	});
	it("other problems", async () => {
		answer(200, '{"scenes": []}'); // 0.12
		await expect(client.state()).rejects.toMatchObject({ text: "LTM zu alt" });
		answer(200, "<html>");
		await expect(client.state()).rejects.toMatchObject({ text: "LTM zu alt" });
		answer(409);
		await expect(client.stationLives("a", "cycle")).rejects.toMatchObject({ text: "kein Match" });
		answer(409, '{"detail":{"code":"no_player"}}');
		await expect(client.stationLives("a", "cycle")).rejects.toMatchObject({ text: "keine Karte" });
		answer(404);
		await expect(client.stationLives("a", "cycle")).rejects.toMatchObject({ text: "Station?" });
		await expect(client.resetSlot("a", 0)).rejects.toMatchObject({ text: "Szene?" });
		answer(400);
		await expect(client.stationLives("a", "undo")).rejects.toMatchObject({ text: "kein Undo" });
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
		await expect(client.state()).rejects.toMatchObject({ text: "offline" });
		await expect(new LtmClient(() => ({})).state()).rejects.toMatchObject({ text: "Token?" });
	});
	it("sends address, token and group", async () => {
		answer(200);
		await client.newRound("bühne", 1);
		const [url, init] = vi.mocked(fetch).mock.calls[0]!;
		expect(url).toBe("http://10.0.0.1:7990/api/control/scenes/b%C3%BChne/rounds?group=1");
		expect(init!.headers).toMatchObject({ Authorization: "Bearer t" });
		expect(normalizeHost("")).toBe("http://127.0.0.1:7990");
		expect(normalizeHost("https://x/")).toBe("https://x");
	});
});
