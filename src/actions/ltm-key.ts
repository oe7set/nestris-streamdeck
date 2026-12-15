import {
	type DidReceiveSettingsEvent,
	type KeyAction,
	type KeyDownEvent,
	type KeyUpEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";

import { type LtmClient, LtmError, OFFLINE } from "../ltm/client";
import type { Snapshot, Store } from "../ltm/store";
import type { ControlState } from "../ltm/types";
import { Confirm, Press } from "../press";
import type { Overlay } from "../render/keys";
import { toDataUri } from "../render/svg";

export type TargetSettings = { target?: string };

const FLASH_MS = 1500;

/** One visible key. */
export type Key = {
	action: KeyAction<TargetSettings>;
	target: string | undefined;
	press: Press;
	confirm: Confirm;
	busy: boolean;
	flash: string | null;
	flashTimer?: NodeJS.Timeout;
	shown?: string;
	unsubscribe: () => void;
};

/** Common part of all NestrisLTM keys: drawing from the store, presses, errors. */
export abstract class LtmKeyAction extends SingletonAction<TargetSettings> {
	private readonly keys = new Map<string, Key>();
	protected readonly longPress: boolean = false;

	constructor(
		protected readonly client: LtmClient,
		protected readonly store: Store,
	) {
		super();
	}

	protected abstract image(snapshot: Snapshot, target: string | undefined, overlay: Overlay): string;
	/** Short press; may ask `key.confirm` first and return without acting. */
	protected abstract short(key: Key): Promise<void>;
	protected async long(_key: Key): Promise<void> {}

	override onWillAppear(ev: WillAppearEvent<TargetSettings>): void {
		if (!ev.action.isKey()) return;
		this.remove(ev.action.id);
		const key: Key = {
			action: ev.action,
			target: ev.payload.settings.target,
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
		key.unsubscribe = this.store.subscribe(() => this.draw(key));
		this.draw(key);
	}

	override onWillDisappear(ev: WillDisappearEvent<TargetSettings>): void {
		this.remove(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<TargetSettings>): void {
		const key = this.keys.get(ev.action.id);
		if (!key) return;
		key.target = ev.payload.settings.target;
		key.confirm.cancel();
		this.draw(key);
	}

	override onKeyDown(ev: KeyDownEvent<TargetSettings>): void {
		this.keys.get(ev.action.id)?.press.keyDown();
	}

	override onKeyUp(ev: KeyUpEvent<TargetSettings>): void {
		this.keys.get(ev.action.id)?.press.keyUp();
	}

	/** The state a decision may rest on; throws when it is not up to date. */
	protected current(): ControlState {
		const { state, error } = this.store.snapshot;
		if (!state || error) throw new LtmError(error ?? OFFLINE);
		return state;
	}

	protected flash(key: Key, message: string): void {
		clearTimeout(key.flashTimer);
		key.flash = message;
		key.flashTimer = setTimeout(() => {
			key.flash = null;
			this.draw(key);
		}, FLASH_MS);
	}

	/** One request at a time per key: presses meanwhile are ignored. */
	private async run(key: Key, command: () => Promise<void>): Promise<void> {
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

	private draw(key: Key): void {
		if (this.keys.get(key.action.id) !== key) return; // gone meanwhile
		const image = toDataUri(this.image(this.store.snapshot, key.target, { confirm: key.confirm.pending, flash: key.flash }));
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
