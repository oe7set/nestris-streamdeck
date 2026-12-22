import streamDeck, { LogLevel } from "@elgato/streamdeck";

import { HeartsAction } from "./actions/hearts";
import { NextRoundAction } from "./actions/next-round";
import { ObsDuelAction, ObsFourAction, ObsPlayerAction, ObsSceneAction } from "./actions/obs-keys";
import { ResetSlotAction } from "./actions/reset-slot";
import { RoundModeAction } from "./actions/round-mode";
import { type Connection, LtmClient, LtmError } from "./ltm/client";
import { Store } from "./ltm/store";
import { type Item, roundItems, slotItems, stationItems } from "./ltm/targets";
import type { ControlState } from "./ltm/types";
import { ObsConnection } from "./obs/connection";

// Never DEBUG/TRACE: those levels write all messages, and so the token, to the log.
streamDeck.logger.setLevel(LogLevel.INFO);

let connection: Connection = {};
const client = new LtmClient(() => connection);
const store = new Store(() => client.state());
const obs = new ObsConnection();

streamDeck.actions.registerAction(new HeartsAction(client, store));
streamDeck.actions.registerAction(new ObsPlayerAction(obs, store));
streamDeck.actions.registerAction(new ObsDuelAction(obs, store));
streamDeck.actions.registerAction(new ObsFourAction(obs, store));
streamDeck.actions.registerAction(new ObsSceneAction(obs));
streamDeck.actions.registerAction(new NextRoundAction(client, store));
streamDeck.actions.registerAction(new ResetSlotAction(client, store));
streamDeck.actions.registerAction(new RoundModeAction(client, store));

// Address and token are shared by all keys.
streamDeck.settings.onDidReceiveGlobalSettings<Connection>((ev) => {
	const { host, token } = ev.settings;
	if (host === connection.host && token === connection.token) return;
	connection = { host, token };
	void store.reset();
});

// The lists of the settings pages (sdpi-components "datasource").
type ListItem = Item & { disabled?: boolean };
const notice = (label: string): ListItem[] => [{ label, value: "", disabled: true }];
const fromLtm = (items: (state: ControlState) => Item[], none: string) => async (): Promise<ListItem[]> => {
	try {
		const list = items(await client.state());
		return list.length ? list : notice(none);
	} catch (err) {
		return notice(`NestrisLTM: ${err instanceof LtmError ? err.text : "Fehler"}`);
	}
};
const SOURCES: Record<string, () => Promise<ListItem[]>> = {
	stations: fromLtm(stationItems, "Keine Station in NestrisLTM"),
	slots: fromLtm(slotItems, "Keine Szene in NestrisLTM"),
	rounds: fromLtm(roundItems, "Keine Szene in NestrisLTM"),
	// The key whose settings are open keeps the connection to OBS alive.
	obsscenes: async () => {
		const { scenes, error } = obs.snapshot;
		return error ? notice(`OBS: ${error}`) : scenes.map((name) => ({ label: name, value: name }));
	},
};

streamDeck.ui.onSendToPlugin<{ event?: string }>(async (ev) => {
	const event = ev.payload?.event;
	const items = event ? await SOURCES[event]?.() : undefined;
	if (event && items) await streamDeck.ui.current?.sendToPropertyInspector({ event, items });
});

await streamDeck.connect();
await streamDeck.settings.getGlobalSettings();
