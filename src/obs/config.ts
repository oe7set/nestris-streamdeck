import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type ObsConfig = { enabled: boolean; port: number; password?: string };

function configPath(): string {
	if (process.env.NESTRIS_OBS_WEBSOCKET_CONFIG) return process.env.NESTRIS_OBS_WEBSOCKET_CONFIG; // tests
	const base =
		process.platform === "darwin"
			? path.join(os.homedir(), "Library", "Application Support")
			: (process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming"));
	return path.join(base, "obs-studio", "plugin_config", "obs-websocket", "config.json");
}

/** Settings of the WebSocket server built into the OBS on this PC; `null` without OBS. */
export async function readObsConfig(): Promise<ObsConfig | null> {
	try {
		const raw = JSON.parse((await readFile(configPath(), "utf8")).replace(/^\uFEFF/, "")) as Record<string, unknown>;
		return {
			enabled: raw.server_enabled === true,
			port: typeof raw.server_port === "number" ? raw.server_port : 4455,
			password: raw.auth_required === false ? undefined : String(raw.server_password ?? ""),
		};
	} catch {
		return null;
	}
}
