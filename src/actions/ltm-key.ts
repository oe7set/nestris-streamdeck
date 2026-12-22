import { type LtmClient, LtmError, OFFLINE } from "../ltm/client";
import type { Store } from "../ltm/store";
import type { ControlState } from "../ltm/types";
import { DeckKeyAction, type Settings } from "./deck-key";

export type TargetSettings = { target?: string };

/** A key that shows and changes something in NestrisLTM. */
export abstract class LtmKeyAction<S extends Settings = TargetSettings> extends DeckKeyAction<S> {
	constructor(
		protected readonly client: LtmClient,
		protected readonly store: Store,
	) {
		super([store]);
	}

	/** The state a decision may rest on; throws when it is not up to date. */
	protected current(): ControlState {
		const { state, error } = this.store.snapshot;
		if (!state || error) throw new LtmError(error ?? OFFLINE);
		return state;
	}
}
