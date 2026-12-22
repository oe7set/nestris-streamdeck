import {
	type DidReceiveSettingsEvent,
	type KeyAction,
	type KeyDownEvent,
	type KeyUpEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import { Confirm, Press } from "../press";
import type { Overlay } from "../render/keys";
import { toDataUri } from "../render/svg";

/** All settings of a key are short texts. */
export type Settings = Record<string, string | undefined>;

/** Something that tells the keys when to draw again. */
export type Source = { subscribe(listener: () => void): () => void };

const FLASH_MS = 1500;

/** One visible key. */
export type Key<S extends Settings> = {
	action: KeyAction<S>;
	settings: S;
	press: Press;
	confirm: Confirm;
	busy: boolean;
	flash: string | null;
	flashTimer?: NodeJS.Timeout;
	shown?: string;
	unsubscribe: () => void;
};

/** Common part of all keys: drawing when a source changes, presses, errors. */
export abstract class DeckKeyAction<S extends Settings> extends SingletonAction<S> {
	private readonly keys = new Map<string, Key<S>>();
	protected readonly longPress: boolean = false;

	constructor(private readonly sources: Source[]) {
		super();
	}

	protected abstract image(settings: S, overlay: Overlay): string;
	/** Short press; may ask `key.confirm` first and return without acting. */
	protected abstract short(key: Key<S>): Promise<void>;
	protected async long(_key: Key<S>): Promise<void> {}

	override onWillAppear(ev: WillAppearEvent<S>): void {
		if (!ev.action.isKey()) return;
		this.remove(ev.action.id);
		const key: Key<S> = {
			action: ev.action,
			settings: ev.payload.settings as S,
			press: new Press(
				() => void this.run(key, () => this.short(key)),
				this.longPress ? () => void this.run(key, () => this.long(key)) : undefined,
			),
			confirm: new Confirm(() => this.draw(key)),
			busy: false,
			flash: null,
			unsubscribe: () => {},
		};
		this.keys.set(key.action.id, key);
		const stops = this.sources.map((source) => source.subscribe(() => this.draw(key)));
		key.unsubscribe = () => stops.forEach((stop) => stop());
		this.draw(key);
	}

	override onWillDisappear(ev: WillDisappearEvent<S>): void {
		this.remove(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<S>): void {
		const key = this.keys.get(ev.action.id);
		if (!key) return;
		key.settings = ev.payload.settings as S;
		key.confirm.cancel();
		this.draw(key);
	}

	override onKeyDown(ev: KeyDownEvent<S>): void {
		this.keys.get(ev.action.id)?.press.keyDown();
	}

	override onKeyUp(ev: KeyUpEvent<S>): void {
		this.keys.get(ev.action.id)?.press.keyUp();
	}

	protected flash(key: Key<S>, message: string): void {
		clearTimeout(key.flashTimer);
		key.flash = message;
		key.flashTimer = setTimeout(() => {
			key.flash = null;
			this.draw(key);
		}, FLASH_MS);
	}

	/** One request at a time per key: presses meanwhile are ignored. */
	private async run(key: Key<S>, command: () => Promise<void>): Promise<void> {
		if (key.busy) return;
		key.busy = true;
		try {
			await command();
		} catch (err) {
			this.flash(key, err instanceof LtmError ? err.text : "Fehler");
			await key.action.showAlert();
		} finally {
			key.busy = false;
			this.draw(key);
		}
	}

	protected draw(key: Key<S>): void {
		if (this.keys.get(key.action.id) !== key) return; // gone meanwhile
		const image = toDataUri(this.image(key.settings, { confirm: key.confirm.pending, flash: key.flash }));
		if (key.shown === image) return;
		key.shown = image;
		void key.action.setImage(image);
	}

	private remove(id: string): void {
		const key = this.keys.get(id);
		if (!key) return;
		this.keys.delete(id);
		key.press.cancel();
		key.confirm.cancel();
		clearTimeout(key.flashTimer);
		key.unsubscribe();
	}
}
