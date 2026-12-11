/** MVP visual: branded SVG card. Phase 2 may swap to YandexART / Kandinsky. */
export function buildPostSvg(args: {
  topic: string;
  imageIdea: string;
  niche?: string;
}): string {
  const topic = escapeXml(truncate(args.topic, 80));
  const idea = escapeXml(truncate(args.imageIdea, 120));
  const niche = escapeXml(truncate(args.niche ?? "VK SMM", 40));
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1b4332"/>
      <stop offset="100%" stop-color="#081c15"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <rect x="64" y="64" width="952" height="952" rx="28" fill="none" stroke="#95d5b2" stroke-width="4"/>
  <text x="96" y="160" fill="#95d5b2" font-family="Georgia, serif" font-size="28">${niche}</text>
  <foreignObject x="96" y="220" width="888" height="480">
    <div xmlns="http://www.w3.org/1999/xhtml" style="color:#f8f9fa;font-family:Georgia,serif;font-size:54px;line-height:1.2;font-weight:700">${topic}</div>
  </foreignObject>
  <foreignObject x="96" y="760" width="888" height="200">
    <div xmlns="http://www.w3.org/1999/xhtml" style="color:#b7e4c7;font-family:Helvetica,Arial,sans-serif;font-size:28px;line-height:1.35">${idea}</div>
  </foreignObject>
</svg>`;
}

function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
