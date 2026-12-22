import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import { stationId, type StationSettings } from "../ltm/targets";
import { heartsKey, type Overlay } from "../render/keys";
import type { Key } from "./deck-key";
import { LtmKeyAction } from "./ltm-key";

/** Hearts of the player at a station. Short: 2 -> 1 -> 0 -> 2, long: undo the match's last change. */
@action({ UUID: "at.retroverse.nestrisltm.hearts" })
export class HeartsAction extends LtmKeyAction<StationSettings> {
	protected override readonly longPress = true;

	protected override image(settings: StationSettings, overlay: Overlay): string {
		return heartsKey(this.store.snapshot, settings, overlay);
	}

	/** Keys of version 0.1 were tied to a scene's slot: keep its station for good. */
	protected override draw(key: Key<StationSettings>): void {
		if (!key.settings.station && key.settings.target) {
			const station = stationId(this.store.snapshot.state, key.settings);
			if (station) {
				key.settings = { station, color: key.settings.color };
				void key.action.setSettings(key.settings);
			}
		}
		super.draw(key);
	}

	protected override async short(key: Key<StationSettings>): Promise<void> {
		await this.client.stationLives(this.station(key), "cycle");
		await this.store.refresh();
	}

	protected override async long(key: Key<StationSettings>): Promise<void> {
		await this.client.stationLives(this.station(key), "undo");
		this.flash(key, "zurück");
		await this.store.refresh();
	}

	private station(key: Key<StationSettings>): string {
		const id = stationId(this.current(), key.settings);
		if (!id) throw new LtmError("Station?");
		return id;
	}
}
