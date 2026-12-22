import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import { findScene, parseTarget } from "../ltm/targets";
import { type Overlay, resetSlotKey } from "../render/keys";
import type { Key } from "./deck-key";
import { LtmKeyAction, type TargetSettings } from "./ltm-key";

function slotOf(settings: TargetSettings): { scene: string; slot: number } {
	const target = parseTarget(settings.target);
	if (!target || target.index === null) throw new LtmError("Spieler?");
	return { scene: target.scene, slot: target.index };
}

/** Lets a slot play again in this round. Always asks first. */
@action({ UUID: "at.retroverse.nestrisltm.resetslot" })
export class ResetSlotAction extends LtmKeyAction {
	protected override image(settings: TargetSettings, overlay: Overlay): string {
		return resetSlotKey(this.store.snapshot, settings.target, overlay);
	}

	protected override async short(key: Key<TargetSettings>): Promise<void> {
		const { scene, slot } = slotOf(key.settings);
		const round = findScene(this.current(), scene)?.groups.find((g) => g.slots.includes(slot))?.round;
		if (round === undefined) throw new LtmError("Szene?");
		if (!key.confirm.ask(String(round))) return;
		await this.client.resetSlot(scene, slot);
		this.flash(key, "zurückgesetzt");
		await this.store.refresh();
	}
}
