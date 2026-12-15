/** Building blocks of the 144 x 144 key images. */
export const COLORS = {
	background: "#0b0f1e",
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

export function heart(x: number, y: number, px: number, full: boolean): string {
	const colors = full ? FULL : EMPTY;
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

/** Coloured strip at the bottom of the key. */
export function banner(value: string, fill: string, color = "#ffffff"): string {
	return `<rect x="0" y="114" width="144" height="30" fill="${fill}"/>${text(value, 136, 21, color)}`;
}

export function key(body: string): string {
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144" font-family="Arial, Helvetica, sans-serif" font-weight="bold">` +
		`<rect width="144" height="144" fill="${COLORS.background}"/>${body}</svg>`
	);
}

export const toDataUri = (svg: string): string => `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
