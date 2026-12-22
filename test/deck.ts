import { type ChildProcess, spawn } from "node:child_process";
import path from "node:path";
import { type WebSocket, WebSocketServer } from "ws";

const ROOT = path.resolve(import.meta.dirname, "..");
const PLUGIN = path.join(ROOT, "at.retroverse.nestrisltm.sdPlugin");
const DEVICE = "deck";

/** Plays the Stream Deck software: starts the built plugin and talks its protocol. */
export class FakeDeck {
	readonly images = new Map<string, string>();
	readonly saved = new Map<string, any>();
	readonly alerts: string[] = [];
	readonly toInspector: any[] = [];
	private socket!: WebSocket;

	private constructor(
		private readonly server: WebSocketServer,
		private readonly child: ChildProcess,
	) {}

	static async start(globalSettings: object, env: NodeJS.ProcessEnv = {}): Promise<FakeDeck> {
		const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
		await new Promise((resolve) => server.once("listening", resolve));
		const info = {
			application: { font: "", language: "de", platform: "windows", platformVersion: "11", version: "7.0.3" },
			plugin: { uuid: "at.retroverse.nestrisltm", version: "0.1.0.0" },
			devicePixelRatio: 1,
			colors: {},
			devices: [{ id: DEVICE, name: "Deck", size: { columns: 5, rows: 3 }, type: 0 }],
		};
		const port = (server.address() as { port: number }).port;
		const args = ["bin/plugin.js", "-port", `${port}`, "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)];
		const child = spawn(process.execPath, args, { cwd: PLUGIN, env: { ...process.env, ...env }, stdio: "inherit" });
		const deck = new FakeDeck(server, child);
		await new Promise<void>((resolve) => {
			server.once("connection", (socket) => {
				deck.socket = socket;
				socket.on("message", (raw) => {
					const msg = JSON.parse(String(raw));
					if (msg.event === "registerPlugin") resolve();
					else if (msg.event === "getGlobalSettings") deck.globalSettings(globalSettings);
					else if (msg.event === "setImage") deck.images.set(msg.context, decodeURIComponent(msg.payload.image.split(",").slice(1).join(",")));
					else if (msg.event === "setSettings") deck.saved.set(msg.context, msg.payload);
					else if (msg.event === "showAlert") deck.alerts.push(msg.context);
					else if (msg.event === "sendToPropertyInspector") deck.toInspector.push(msg.payload);
				});
			});
		});
		return deck;
	}

	send(message: object): void {
		this.socket.send(JSON.stringify(message));
	}
	globalSettings(settings: object): void {
		this.send({ event: "didReceiveGlobalSettings", payload: { settings } });
	}
	key(event: string, action: string, context: string, settings: string | object = {}): void {
		const payload = { controller: "Keypad", coordinates: { column: 0, row: 0 }, isInMultiAction: false, settings: typeof settings === "string" ? { target: settings } : settings };
		this.send({ event, action: `at.retroverse.nestrisltm.${action}`, context, device: DEVICE, payload });
	}
	async press(action: string, context: string, ms = 30): Promise<void> {
		this.key("keyDown", action, context);
		await new Promise((r) => setTimeout(r, ms));
		this.key("keyUp", action, context);
	}
	async stop(): Promise<void> {
		this.child.kill();
		this.socket.terminate();
		await new Promise((resolve) => this.server.close(resolve));
	}
}
