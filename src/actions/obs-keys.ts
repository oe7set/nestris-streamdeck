import { action } from "@elgato/streamdeck";

import { LtmError } from "../ltm/client";
import type { Store } from "../ltm/store";
import type { ObsConnection } from "../obs/connection";
import type { Overlay } from "../render/keys";
import { playersKey, type PlayersSettings, sceneKey, type SceneSettings } from "../render/obs-keys";
import { DeckKeyAction, type Key, type Settings, type Source } from "./deck-key";

/** A key that puts an OBS scene on air. NestrisLTM only supplies names. */
abstract class ObsKeyAction<S extends Settings & { scene?: string }> extends DeckKeyAction<S> {
	constructor(
		protected readonly obs: ObsConnection,
		sources: Source[] = [],
	) {
		super([obs, ...sources]);
	}

	protected override async short(key: Key<S>): Promise<void> {
		if (!key.settings.scene) throw new LtmError("Szene?");
		await this.obs.show(key.settings.scene);
	}
}

abstract class PlayersAction extends ObsKeyAction<PlayersSettings> {
	protected abstract readonly count: 1 | 2 | 4;

	constructor(
		obs: ObsConnection,
		private readonly store: Store,
	) {
		super(obs, [store]);
	}

	protected override image(settings: PlayersSettings, overlay: Overlay): string {
		return playersKey(this.store.snapshot.state, this.obs.snapshot, settings, this.count, overlay);
	}
}

@action({ UUID: "at.retroverse.nestrisltm.obsplayer" })
export class ObsPlayerAction extends PlayersAction {
	protected override readonly count = 1;
}

@action({ UUID: "at.retroverse.nestrisltm.obsduel" })
export class ObsDuelAction extends PlayersAction {
	protected override readonly count = 2;
}

@action({ UUID: "at.retroverse.nestrisltm.obsfour" })
export class ObsFourAction extends PlayersAction {
	protected override readonly count = 4;
}

/** Any scene with a text of its own, e.g. the break picture. */
@action({ UUID: "at.retroverse.nestrisltm.obsscene" })
export class ObsSceneAction extends ObsKeyAction<SceneSettings> {
	protected override image(settings: SceneSettings, overlay: Overlay): string {
		return sceneKey(this.obs.snapshot, settings, overlay);
	}
}
