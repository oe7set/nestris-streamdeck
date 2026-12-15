import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import type { Snapshot } from "../ltm/store";
import { parseTarget } from "../ltm/targets";
import { heartsKey, type Overlay } from "../render/keys";
import { type Key, LtmKeyAction } from "./ltm-key";

export function slotOf(key: Key): { scene: string; slot: number } {
	const target = parseTarget(key.target);
	if (!target || target.index === null) throw new LtmError("Spieler?");
	return { scene: target.scene, slot: target.index };
}

/** Hearts of one player. Short: 2 -> 1 -> 0 -> 2, long: undo the match's last change. */
@action({ UUID: "at.retroverse.nestrisltm.hearts" })
export class HeartsAction extends LtmKeyAction {
	protected override readonly longPress = true;

	protected override image(snapshot: Snapshot, target: string | undefined, overlay: Overlay): string {
		return heartsKey(snapshot, target, overlay);
	}

	protected override async short(key: Key): Promise<void> {
		const { scene, slot } = slotOf(key);
		await this.client.cycleLives(scene, slot);
		await this.store.refresh();
	}

	protected override async long(key: Key): Promise<void> {
		const { scene, slot } = slotOf(key);
		await this.client.undoLives(scene, slot);
		this.flash(key, "zurück");
		await this.store.refresh();
	}
}
