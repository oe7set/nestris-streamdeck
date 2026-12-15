import streamDeck, { LogLevel } from "@elgato/streamdeck";

import { HeartsAction } from "./actions/hearts";
import { NextRoundAction } from "./actions/next-round";
import { ResetSlotAction } from "./actions/reset-slot";
import { RoundModeAction } from "./actions/round-mode";
import { type Connection, LtmClient, LtmError } from "./ltm/client";
import { Store } from "./ltm/store";
import { heartItems, type Item, roundItems, slotItems } from "./ltm/targets";
import type { ControlState } from "./ltm/types";

// Never DEBUG/TRACE: those levels write all messages, and so the token, to the log.
streamDeck.logger.setLevel(LogLevel.INFO);

let connection: Connection = {};
const client = new LtmClient(() => connection);
const store = new Store(() => client.state());

streamDeck.actions.registerAction(new HeartsAction(client, store));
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
const SOURCES: Record<string, (state: ControlState) => Item[]> = { hearts: heartItems, slots: slotItems, rounds: roundItems };

streamDeck.ui.onSendToPlugin<{ event?: string }>(async (ev) => {
	const event = ev.payload?.event;
	const items = event ? SOURCES[event] : undefined;
	if (!event || !items) return;
	let list: (Item & { disabled?: boolean })[];
	try {
		list = items(await client.state());
		if (list.length === 0) list = [{ label: "Keine Szene in NestrisLTM", value: "", disabled: true }];
	} catch (err) {
		const problem = err instanceof LtmError ? err.text : "Fehler";
		list = [{ label: `Keine Verbindung: ${problem}`, value: "", disabled: true }];
	}
	await streamDeck.ui.current?.sendToPropertyInspector({ event, items: list });
});

await streamDeck.connect();
await streamDeck.settings.getGlobalSettings();
