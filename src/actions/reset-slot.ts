import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import type { Snapshot } from "../ltm/store";
import { findScene } from "../ltm/targets";
import { type Overlay, resetSlotKey } from "../render/keys";
import { slotOf } from "./hearts";
import { type Key, LtmKeyAction } from "./ltm-key";

/** Lets a slot play again in this round. Always asks first. */
@action({ UUID: "at.retroverse.nestrisltm.resetslot" })
export class ResetSlotAction extends LtmKeyAction {
	protected override image(snapshot: Snapshot, target: string | undefined, overlay: Overlay): string {
		return resetSlotKey(snapshot, target, overlay);
	}

	protected override async short(key: Key): Promise<void> {
		const { scene, slot } = slotOf(key);
		const round = findScene(this.current(), scene)?.groups.find((g) => g.slots.includes(slot))?.round;
		if (round === undefined) throw new LtmError("Szene?");
		if (!key.confirm.ask(String(round))) return;
		await this.client.resetSlot(scene, slot);
		this.flash(key, "zurückgesetzt");
		await this.store.refresh();
	}
}
