import { action } from "@elgato/streamdeck";

import { type Overlay, roundModeKey } from "../render/keys";
import type { Key } from "./deck-key";
import { LtmKeyAction, type TargetSettings } from "./ltm-key";

/** Next round by hand or by itself (one switch for all scenes). */
@action({ UUID: "at.retroverse.nestrisltm.roundmode" })
export class RoundModeAction extends LtmKeyAction {
	protected override image(_settings: TargetSettings, overlay: Overlay): string {
		return roundModeKey(this.store.snapshot, overlay);
	}

	protected override async short(_key: Key<TargetSettings>): Promise<void> {
		await this.client.setNextRound(this.current().next_round === "auto" ? "manual" : "auto");
		await this.store.refresh();
	}
}
