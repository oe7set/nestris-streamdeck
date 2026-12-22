import { isDark, type Theme, theme } from "./colors";

/** Building blocks of the 144 x 144 key images. */
export const COLORS = {
	text: "#f1f5f9",
	muted: "#94a3b8",
	red: "#e8203a",
	green: "#16a34a",
	gold: "#f5b800",
	blue: "#2563eb",
	neutral: "#1e293b",
	notice: "#475569",
};

// 11 x 10 pixel heart (same artwork as the NestrisLTM overlay).
const SHAPE = [
	"..OO...OO..",
	".ORRO.ORRO.",
	"ORWRRORRRRO",
	"ORRRRRRRRRO",
	"ORRRRRRRRRO",
	".ORRRRRRRO.",
	"..ORRRRRO..",
	"...ORRRO...",
	"....ORO....",
	".....O.....",
];
export const HEART_W = 11;
export const HEART_H = 10;
const FULL: Record<string, string> = { O: "#5c0b18", R: "#e8203a", W: "#ffe8ea" };
const EMPTY: Record<string, string> = { O: "#9a9aa6", R: "#1c1c26", W: "#1c1c26" };

export function heart(x: number, y: number, px: number, full: boolean, on: Theme = theme(undefined)): string {
	// On a coloured key the outline takes the text colour: a red heart stays visible on red.
	const plain = full ? FULL : EMPTY;
	const colors = isDark(on) ? plain : { ...plain, O: on.text };
	let out = "";
	SHAPE.forEach((row, ry) => {
		// One rect per run of equal pixels.
		for (const run of row.matchAll(/O+|R+|W+/g)) {
			out += `<rect x="${x + run.index * px}" y="${y + ry * px}" width="${run[0].length * px}" height="${px}" fill="${colors[run[0][0]!]}"/>`;
		}
	});
	return `<g id="${full ? "full" : "empty"}">${out}</g>`;
}

export function escapeXml(text: string): string {
	const map: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" };
	return text.replace(/[<>&"']/g, (c) => map[c]!);
}

/** Rough width of bold Arial in em; the Stream Deck cannot measure text for us. */
function widthEm(text: string): number {
	let w = 0;
	for (const c of text) w += /[iIl.,:;'|! ]/.test(c) ? 0.36 : /[MWmw@]/.test(c) ? 0.92 : /[A-ZÄÖÜ]/.test(c) ? 0.72 : 0.6;
	return w;
}

/** Centred text that shrinks to the key's width, then gets cut. */
export function text(value: string, y: number, size: number, color: string = COLORS.text, min = 16): string {
	const room = 136;
	let chars = [...value];
	let s = size;
	while (s > min && widthEm(value) * s > room) s--;
	let shown = value;
	while (chars.length > 1 && widthEm(shown) * s > room) {
		chars = chars.slice(0, -1);
		shown = `${chars.join("")}…`;
	}
	return `<text x="72" y="${y}" font-size="${s}" fill="${color}" text-anchor="middle">${escapeXml(shown)}</text>`;
}

/** One line, or two when it would get too small in one. Centred on `middle`. */
export function label(value: string, middle: number, size: number, color: string): string {
	const words = value.trim().split(/\s+/);
	const shown = words.join(" ");
	if (words.length < 2 || widthEm(shown) * size <= 136 * 1.25) return text(shown, middle + size * 0.36, size, color);
	// Split where the longer of the two lines is shortest.
	let best = [shown, ""] as [string, string];
	let width = Infinity;
	for (let i = 1; i < words.length; i++) {
		const lines: [string, string] = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
		const w = Math.max(widthEm(lines[0]), widthEm(lines[1]));
		if (w < width) [best, width] = [lines, w];
	}
	const s = Math.max(16, Math.min(size, Math.floor(136 / width)));
	return text(best[0], middle - s * 0.2, s, color) + text(best[1], middle + s * 0.95, s, color);
}

/** Coloured strip at the bottom of the key. */
export const BANNER_TOP = 114;

export function banner(value: string, fill: string, color = "#ffffff"): string {
	return (
		`<rect x="0" y="${BANNER_TOP - 2}" width="144" height="2" fill="#ffffff"/>` +
		`<rect x="0" y="${BANNER_TOP}" width="144" height="30" fill="${fill}"/>${text(value, 136, 21, color)}`
	);
}

export function key(body: string, background: string = theme(undefined).background): string {
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144" font-family="Arial, Helvetica, sans-serif" font-weight="bold">` +
		`<rect width="144" height="144" fill="${background}"/>${body}</svg>`
	);
}

export const toDataUri = (svg: string): string => `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
