import { LtmError, OFFLINE } from "./client";
import type { ControlState } from "./types";

export const POLL_MS = 1000;

/** What all keys draw from: the last good state and the current problem. */
export type Snapshot = { state: ControlState | null; error: string | null };

/**
 * One poll per second for all keys together, only while a key is visible.
 * A refresh after a key press overtakes a poll that is still under way, so an
 * older answer never overwrites a newer one.
 */
export class Store {
	snapshot: Snapshot = { state: null, error: null };
	private readonly listeners = new Set<() => void>();
	private timer: NodeJS.Timeout | undefined;
	private sequence = 0;

	constructor(private readonly load: () => Promise<ControlState>) {}

	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		if (this.listeners.size === 1) void this.refresh();
		return () => {
			this.listeners.delete(listener);
			if (this.listeners.size === 0) this.stop();
		};
	}

	/** Address or token changed: the old server's state is worth nothing. */
	async reset(): Promise<void> {
		this.snapshot = { state: null, error: null };
		if (this.listeners.size > 0) await this.refresh();
	}

	async refresh(): Promise<void> {
		const mine = ++this.sequence;
		clearTimeout(this.timer);
		let next: Snapshot;
		try {
			next = { state: await this.load(), error: null };
		} catch (err) {
			next = { state: this.snapshot.state, error: err instanceof LtmError ? err.text : OFFLINE };
		}
		if (mine !== this.sequence) return;
		this.snapshot = next;
		if (this.listeners.size > 0) this.timer = setTimeout(() => void this.refresh(), POLL_MS);
		for (const listener of [...this.listeners]) listener();
	}

	private stop(): void {
		clearTimeout(this.timer);
		this.sequence++; // drop an answer still under way
	}
}
