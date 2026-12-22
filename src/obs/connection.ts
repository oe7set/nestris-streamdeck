import OBSWebSocket, { EventSubscription, OBSWebSocketError } from "obs-websocket-js/json";

import { LtmError } from "../ltm/client";
import { type ObsConfig, readObsConfig } from "./config";

export const RETRY_MS = 3000;
const OBS_OFF = "OBS aus";
const ANSWER_MS = 2500;
const AUTH_FAILED = 4009;
const NOT_FOUND = 600;

/** The library waits forever when the other side says nothing or is lost meanwhile. */
function answered<T>(work: Promise<T>): Promise<T> {
	let timer: NodeJS.Timeout;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error("timeout")), ANSWER_MS);
	});
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** `error` is the short text a key shows; `null` = connected. */
export type ObsSnapshot = { scenes: string[]; live: string | null; error: string | null };

/**
 * Connection to the OBS on this PC, only while an OBS key is visible. OBS
 * reports every change itself, so there is no polling.
 */
export class ObsConnection {
	snapshot: ObsSnapshot = { scenes: [], live: null, error: "…" };
	private readonly listeners = new Set<() => void>();
	private socket: OBSWebSocket | null = null;
	private retry: NodeJS.Timeout | undefined;

	constructor(private readonly config: () => Promise<ObsConfig | null> = readObsConfig) {}

	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		if (this.listeners.size === 1) void this.connect();
		return () => {
			this.listeners.delete(listener);
			if (this.listeners.size === 0) this.close();
		};
	}

	/** Shows a scene to the audience at once, in studio mode too. */
	async show(scene: string): Promise<void> {
		if (!this.socket || this.snapshot.error) throw new LtmError(this.snapshot.error ?? OBS_OFF);
		try {
			await answered(this.socket.call("SetCurrentProgramScene", { sceneName: scene }));
		} catch (err) {
			throw new LtmError(err instanceof OBSWebSocketError && err.code === NOT_FOUND ? "Szene?" : "OBS Fehler");
		}
	}

	private async connect(): Promise<void> {
		clearTimeout(this.retry);
		const socket = new OBSWebSocket();
		this.socket = socket;
		const mine = (): boolean => this.socket === socket;
		try {
			const config = await this.config();
			if (!mine()) return;
			if (!config) throw new LtmError(OBS_OFF);
			// Read again on every try: switching it on in OBS is noticed by itself.
			if (!config.enabled) throw new LtmError("WebSocket aus");
			socket.on("CurrentProgramSceneChanged", ({ sceneName }) => mine() && this.set({ live: sceneName }));
			const reload = (): void => void this.load(socket).catch(() => {});
			socket.on("SceneListChanged", reload);
			socket.on("SceneNameChanged", reload);
			socket.on("CurrentSceneCollectionChanged", reload);
			await answered(
				socket.connect(`ws://127.0.0.1:${config.port}`, config.password, {
					eventSubscriptions: EventSubscription.Scenes | EventSubscription.Config,
				}),
			);
			if (!mine()) return void socket.disconnect().catch(() => {});
			socket.on("ConnectionClosed", () => mine() && this.failed(OBS_OFF));
			await this.load(socket);
		} catch (err) {
			void socket.disconnect().catch(() => {});
			if (!mine()) return;
			if (err instanceof LtmError) this.failed(err.text);
			else this.failed((err as { code?: number }).code === AUTH_FAILED ? "OBS Passwort" : OBS_OFF);
		}
	}

	private async load(socket: OBSWebSocket): Promise<void> {
		const list = await answered(socket.call("GetSceneList"));
		if (this.socket !== socket) return;
		// OBS counts from the bottom of its list.
		const scenes = [...list.scenes].sort((a, b) => Number(b.sceneIndex) - Number(a.sceneIndex)).map((s) => String(s.sceneName));
		this.set({ scenes, live: list.currentProgramSceneName, error: null });
	}

	private failed(error: string): void {
		this.socket = null;
		this.set({ live: null, error });
		if (this.listeners.size > 0) this.retry = setTimeout(() => void this.connect(), RETRY_MS);
	}

	private set(change: Partial<ObsSnapshot>): void {
		this.snapshot = { ...this.snapshot, ...change };
		for (const listener of [...this.listeners]) listener();
	}

	private close(): void {
		clearTimeout(this.retry);
		const socket = this.socket;
		this.socket = null;
		this.snapshot = { ...this.snapshot, live: null, error: "…" };
		void socket?.disconnect().catch(() => {});
	}
}
