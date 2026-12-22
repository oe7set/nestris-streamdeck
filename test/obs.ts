import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { type WebSocket, WebSocketServer } from "ws";

const sha = (text: string): string => createHash("sha256").update(text).digest("base64");

/** Plays the WebSocket server of OBS (protocol 5) and its settings file. */
export class FakeObs {
	readonly file = path.join(mkdtempSync(path.join(os.tmpdir(), "fake-obs-")), "config.json");
	readonly switched: string[] = [];
	live = "Szene Pause";
	/** Scenes in the order OBS shows them. */
	scenes = ["Player 1", "1vs2", "ALL 4", "Szene Pause"];
	private readonly password = "obs-geheim";
	private server: WebSocketServer | null = null;
	private port = 0;

	async start(): Promise<void> {
		this.server = new WebSocketServer({ port: this.port, host: "127.0.0.1" });
		await new Promise((resolve) => this.server!.once("listening", resolve));
		this.port = (this.server.address() as { port: number }).port;
		this.server.on("connection", (socket) => this.serve(socket));
	}
	config(over: object = {}): void {
		// OBS writes its files with a BOM now and then.
		const settings = { server_enabled: true, server_port: this.port, auth_required: true, server_password: this.password, ...over };
		writeFileSync(this.file, "\uFEFF" + JSON.stringify(settings));
	}
	get clients(): number {
		return this.server?.clients.size ?? 0;
	}
	async stop(): Promise<void> {
		for (const c of this.server?.clients ?? []) c.terminate();
		await new Promise((resolve) => (this.server ? this.server.close(resolve) : resolve(null)));
		this.server = null;
	}
	/** Someone clicks in OBS itself. */
	show(name: string): void {
		this.live = name;
		this.event("CurrentProgramSceneChanged", { sceneName: name, sceneUuid: name });
	}
	rename(from: string, to: string): void {
		this.scenes = this.scenes.map((s) => (s === from ? to : s));
		this.event("SceneNameChanged", { sceneUuid: from, oldSceneName: from, sceneName: to });
	}
	private event(eventType: string, eventData: object): void {
		for (const c of this.server?.clients ?? []) c.send(JSON.stringify({ op: 5, d: { eventType, eventIntent: 4, eventData } }));
	}
	private serve(socket: WebSocket): void {
		const auth = { salt: "salz", challenge: "frage" };
		const send = (op: number, d: object): void => socket.send(JSON.stringify({ op, d }));
		send(0, { obsWebSocketVersion: "5.6.0", rpcVersion: 1, authentication: auth });
		socket.on("message", (raw) => {
			const { op, d } = JSON.parse(String(raw));
			if (op === 1) {
				if (d.authentication !== sha(sha(this.password + auth.salt) + auth.challenge)) return socket.close(4009, "Authentication failed.");
				return send(2, { negotiatedRpcVersion: 1 });
			}
			const answer = (result: boolean, code: number, responseData?: object): void =>
				send(7, { requestType: d.requestType, requestId: d.requestId, requestStatus: { result, code }, responseData });
			if (d.requestType === "GetSceneList") {
				const n = this.scenes.length;
				const scenes = this.scenes.map((sceneName, i) => ({ sceneName, sceneIndex: n - 1 - i })).reverse();
				return answer(true, 100, { currentProgramSceneName: this.live, scenes });
			}
			const name = d.requestData.sceneName as string;
			if (!this.scenes.includes(name)) return answer(false, 600);
			this.switched.push(name);
			answer(true, 100);
			this.show(name);
		});
	}
}
