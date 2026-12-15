export const LONG_PRESS_MS = 600;
export const CONFIRM_MS = 3000;

/** Short and long press of one key. A long press fires while the key is still held. */
export class Press {
	private timer: NodeJS.Timeout | undefined;
	private down = false;

	constructor(
		private readonly onShort: () => void,
		private readonly onLong?: () => void,
	) {}

	keyDown(): void {
		this.cancel();
		this.down = true;
		if (!this.onLong) return;
		this.timer = setTimeout(() => {
			this.down = false;
			this.onLong?.();
		}, LONG_PRESS_MS);
	}

	keyUp(): void {
		const short = this.down;
		this.cancel();
		if (short) this.onShort();
	}

	cancel(): void {
		clearTimeout(this.timer);
		this.down = false;
	}
}

/**
 * "Sicher?": the first press arms, a second one within three seconds confirms.
 * `subject` is what was asked about (e.g. the round number); when it changed
 * in between, the second press asks again instead of acting on something else.
 */
export class Confirm {
	private timer: NodeJS.Timeout | undefined;
	private subject: string | null = null;

	constructor(private readonly onChange: () => void) {}

	get pending(): boolean {
		return this.subject !== null;
	}

	ask(subject: string): boolean {
		const confirmed = this.subject === subject;
		this.cancel();
		if (confirmed) return true;
		this.subject = subject;
		this.timer = setTimeout(() => {
			this.subject = null;
			this.onChange();
		}, CONFIRM_MS);
		return false;
	}

	cancel(): void {
		clearTimeout(this.timer);
		this.subject = null;
	}
}
