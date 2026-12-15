import { action } from "@elgato/streamdeck";

import type { Snapshot } from "../ltm/store";
import { type Overlay, roundModeKey } from "../render/keys";
import { type Key, LtmKeyAction } from "./ltm-key";

/** Next round by hand or by itself (one switch for all scenes). */
@action({ UUID: "at.retroverse.nestrisltm.roundmode" })
export class RoundModeAction extends LtmKeyAction {
	protected override image(snapshot: Snapshot, _target: string | undefined, overlay: Overlay): string {
		return roundModeKey(snapshot, overlay);
	}

	protected override async short(_key: Key): Promise<void> {
		await this.client.setNextRound(this.current().next_round === "auto" ? "manual" : "auto");
		await this.store.refresh();
	}
}
