import { inspectModel } from "@/lib/provenance";

export const dynamic = "force-dynamic";

type Theme = "espresso" | "ivory" | "coral";

const THEMES: Record<Theme, { bg: string; fg: string; muted: string; accent: string; border: string; chip: string; chipFg: string }> = {
  espresso: { bg: "#181A20", fg: "#FCFCFB", muted: "#B8BCC6", accent: "#1D4ED8", border: "#2A2F3A", chip: "#1D4ED8", chipFg: "#FCFCFB" },
  ivory: { bg: "#FCFCFB", fg: "#181A20", muted: "#71717A", accent: "#1D4ED8", border: "#E4E4E0", chip: "#181A20", chipFg: "#FCFCFB" },
  coral: { bg: "#1D4ED8", fg: "#FCFCFB", muted: "#DBEAFE", accent: "#181A20", border: "#1E40AF", chip: "#FCFCFB", chipFg: "#181A20" },
};

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function mark(x: number, y: number, size: number, theme: Theme): string {
  const t = THEMES[theme];
  const s = size / 32;
  const bracket = theme === "coral" ? "#FCFCFB" : t.accent;
  const inner = theme === "espresso" ? "#FCFCFB" : theme === "ivory" ? "#181A20" : "#181A20";
  return (
    '<g transform="translate(' + x + " " + y + ") scale(" + s + ')">' +
    '<path d="M12 5H7.5C6.1 5 5 6.1 5 7.5V24.5C5 25.9 6.1 27 7.5 27H12" stroke="' + bracket + '" stroke-width="3" fill="none"/>' +
    '<path d="M20 5H24.5C25.9 5 27 6.1 27 7.5V24.5C27 25.9 25.9 27 24.5 27H20" stroke="' + bracket + '" stroke-width="3" fill="none"/>' +
    '<path d="M16 9.5L22.5 16L16 22.5L9.5 16Z" fill="' + inner + '"/>' +
    '<path d="M16 13L19 16L16 19L13 16Z" fill="' + bracket + '"/>' +
    "</g>"
  );
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const modelId = (url.searchParams.get("model") || "deepseek-ai/DeepSeek-R1").trim();
  const themeParam = (url.searchParams.get("theme") || "espresso") as Theme;
  const theme: Theme = themeParam in THEMES ? themeParam : "espresso";
  const format = url.searchParams.get("format") === "card" ? "card" : "pill";
  const t = THEMES[theme];

  let name = "Model unavailable";
  let sha = "";
  let license = "";
  let access = "";
  try {
    const inspected = await inspectModel(modelId);
    name = inspected.model.displayName;
    sha = inspected.model.commitSha.slice(0, 8);
    license = inspected.model.licenseLabel;
    access = inspected.model.gated === false ? "Open Access" : "Gated Access";
  } catch {
    // render a neutral badge when the model cannot be read
  }

  const font = "font-family=\"'Space Grotesk', 'Segoe UI', Helvetica, Arial, sans-serif\"";
  const mono = "font-family=\"'IBM Plex Mono', 'SFMono-Regular', Menlo, monospace\"";
  let svg: string;
  if (format === "pill") {
    const left = "Modelclasp Verified";
    const right = name + "  " + sha;
    const leftW = 150;
    const rightW = Math.max(120, Math.round(right.length * 7.1) + 26);
    const w = leftW + rightW;
    svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="32" viewBox="0 0 ' + w + ' 32" role="img" aria-label="' + esc(left + " " + right) + '">' +
      '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="31" rx="6" fill="' + t.bg + '" stroke="' + t.border + '"/>' +
      '<path d="M6 0.5H' + leftW + "V31.5H6A5.5 5.5 0 0 1 0.5 26V6A5.5 5.5 0 0 1 6 0.5Z\" fill=\"" + t.chip + "\"/>" +
      mark(8, 5, 22, theme === "coral" ? "coral" : theme === "ivory" ? "espresso" : "ivory") +
      '<text x="36" y="20.5" ' + font + ' font-size="12" font-weight="600" fill="' + t.chipFg + '">' + esc(left) + "</text>" +
      '<text x="' + (leftW + 12) + '" y="20.5" ' + mono + ' font-size="12" fill="' + t.fg + '">' + esc(right) + "</text>" +
      "</svg>";
  } else {
    const w = 380;
    const h = 118;
    svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc("Modelclasp verified " + name) + '">' +
      '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) + '" rx="10" fill="' + t.bg + '" stroke="' + t.border + '"/>' +
      '<rect x="0.5" y="0.5" width="6" height="' + (h - 1) + '" rx="3" fill="' + t.accent + '"/>' +
      mark(22, 20, 40, theme) +
      '<text x="76" y="32" ' + font + ' font-size="11" font-weight="600" letter-spacing="1.2" fill="' + t.muted + '">VERIFIED BY MODELCLASP AND PRIMUS ZKTLS</text>' +
      '<text x="76" y="58" ' + font + ' font-size="20" font-weight="700" fill="' + t.fg + '">' + esc(name) + "</text>" +
      '<text x="76" y="84" ' + mono + ' font-size="12" fill="' + t.muted + '">commit ' + esc(sha || "unknown") + "</text>" +
      '<text x="76" y="103" ' + font + ' font-size="12" fill="' + t.fg + '">' + esc(license + (access ? "   " + access : "")) + "</text>" +
      "</svg>";
  }

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
