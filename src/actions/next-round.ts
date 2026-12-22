import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import { findScene, parseTarget } from "../ltm/targets";
import { isPlaying, nextRoundKey, type Overlay, roundGroups } from "../render/keys";
import type { Key } from "./deck-key";
import { LtmKeyAction, type TargetSettings } from "./ltm-key";

/** Starts the next round of a scene (or of one pair). Asks first while somebody plays. */
@action({ UUID: "at.retroverse.nestrisltm.nextround" })
export class NextRoundAction extends LtmKeyAction {
	protected override image(settings: TargetSettings, overlay: Overlay): string {
		return nextRoundKey(this.store.snapshot, settings.target, overlay);
	}

	protected override async short(key: Key<TargetSettings>): Promise<void> {
		const target = parseTarget(key.settings.target);
		const scene = target ? findScene(this.current(), target.scene) : undefined;
		if (!target || !scene) throw new LtmError("Szene?");
		if (scene.qualifying) throw new LtmError("QUALI");
		const groups = roundGroups(scene, target.index);
		if (isPlaying(scene, groups) && !key.confirm.ask(groups.map((g) => g.round).join())) return;
		key.confirm.cancel();
		await this.client.newRound(target.scene, target.index);
		await this.store.refresh();
	}
}
