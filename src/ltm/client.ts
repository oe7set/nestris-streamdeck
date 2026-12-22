import type { ControlState, NextRound } from "./types";

export type Connection = { host?: string; token?: string };

export const DEFAULT_HOST = "http://127.0.0.1:7990";
const TIMEOUT_MS = 2500;

/** A problem as the short text a key shows. */
export class LtmError extends Error {
	constructor(readonly text: string) {
		super(text);
	}
}

export const OFFLINE = "offline";

/** "192.168.1.11:7990/" -> "http://192.168.1.11:7990" */
export function normalizeHost(host: string | undefined): string {
	const value = (host ?? "").trim().replace(/\/+$/, "");
	if (!value) return DEFAULT_HOST;
	return /^https?:\/\//i.test(value) ? value : `http://${value}`;
}

const slotPath = (scene: string, slot: number): string => `/api/control/scenes/${encodeURIComponent(scene)}/slots/${slot}`;

export class LtmClient {
	constructor(private readonly connection: () => Connection) {}

	async state(): Promise<ControlState> {
		// An older NestrisLTM does not know this route.
		const data = (await this.request("GET", "/api/control/state", { notFound: "LTM zu alt" })) as ControlState;
		// 0.12 has the route, but no stations yet.
		if (!Array.isArray(data?.scenes) || !Array.isArray(data.stations)) throw new LtmError("LTM zu alt");
		return data;
	}

	async stationLives(station: string, action: "cycle" | "undo"): Promise<void> {
		await this.request("POST", `/api/control/stations/${encodeURIComponent(station)}/lives/${action}`, {
			notFound: "Station?",
			badRequest: action === "undo" ? "kein Undo" : undefined,
		});
	}

	async newRound(scene: string, group: number | null): Promise<void> {
		const query = group === null ? "" : `?group=${group}`;
		await this.request("POST", `/api/control/scenes/${encodeURIComponent(scene)}/rounds${query}`);
	}

	async resetSlot(scene: string, slot: number): Promise<void> {
		await this.request("POST", `${slotPath(scene, slot)}/reset`);
	}

	async setNextRound(value: NextRound): Promise<void> {
		await this.request("PUT", "/api/control/next-round", { body: { next_round: value } });
	}

	private async request(
		method: string,
		path: string,
		opts: { body?: unknown; notFound?: string; badRequest?: string } = {},
	): Promise<unknown> {
		const { host, token } = this.connection();
		if (!token?.trim()) throw new LtmError("Token?");
		let response: Response;
		let text: string;
		try {
			response = await fetch(normalizeHost(host) + path, {
				method,
				headers: {
					Authorization: `Bearer ${token.trim()}`,
					...(opts.body === undefined ? {} : { "Content-Type": "application/json" }),
				},
				body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			text = await response.text();
		} catch {
			throw new LtmError(OFFLINE);
		}
		switch (response.status) {
			case 400:
				throw new LtmError(opts.badRequest ?? "geht nicht");
			case 401:
			case 403:
				throw new LtmError("Token?");
			case 404:
				throw new LtmError(opts.notFound ?? "Szene?");
			case 409:
				throw new LtmError(text.includes("no_player") ? "keine Karte" : "kein Match");
			case 503:
				throw new LtmError("Datenbank?");
		}
		if (!response.ok) throw new LtmError(`HTTP ${response.status}`);
		try {
			return JSON.parse(text);
		} catch {
			throw new LtmError(opts.notFound ?? "Antwort?");
		}
	}
}
