/** Background colours to tell stations apart, each with a readable text colour. */
export type Theme = { background: string; text: string; muted: string };

const DARK: Theme = { background: "#0b0f1e", text: "#f1f5f9", muted: "#94a3b8" };

export const THEMES: Record<string, Theme> = {
	dark: DARK,
	blue: { background: "#1d4ed8", text: "#ffffff", muted: "#dbeafe" },
	yellow: { background: "#facc15", text: "#111827", muted: "#3f3a10" },
	red: { background: "#b91c1c", text: "#ffffff", muted: "#fee2e2" },
	green: { background: "#15803d", text: "#ffffff", muted: "#dcfce7" },
	orange: { background: "#c2410c", text: "#ffffff", muted: "#ffedd5" },
	purple: { background: "#7e22ce", text: "#ffffff", muted: "#f3e8ff" },
	gray: { background: "#475569", text: "#ffffff", muted: "#e2e8f0" },
};

/** Unknown or missing = dark. */
export const theme = (id: string | undefined): Theme => (id && Object.hasOwn(THEMES, id) ? THEMES[id]! : DARK);

export const isDark = (t: Theme): boolean => t === DARK;
