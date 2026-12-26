import { ImageResponse } from "next/og";

export type PwaIconVariant = "any" | "maskable" | "apple";

/** Lucide `flame` glyph, used as the brand mark of the app. */
const FLAME_PATH =
  "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z";

/**
 * Builds the master 512x512 SVG of the app icon.
 * - `any`: rounded square with a subtle heat ring (desktop / PWA launcher).
 * - `maskable`: full-bleed background with the glyph inside the 80% safe zone.
 * - `apple`: full-bleed square, iOS applies its own corner mask.
 */
export function buildIconSvg(variant: PwaIconVariant = "any"): string {
  const rounded = variant === "any";
  const scale = variant === "any" ? 14 : variant === "maskable" ? 10.5 : 12.5;
  const tx = (256 - 12 * scale).toFixed(1);
  const ty = (256 - 12.2 * scale).toFixed(1);
  const rx = rounded ? ' rx="116"' : "";
  const ring = rounded
    ? '<rect x="14" y="14" width="484" height="484" rx="104" stroke="#f0883e" stroke-opacity="0.35" stroke-width="4"/>'
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="bg" x1="60" y1="20" x2="452" y2="492" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1f2937"/>
      <stop offset="0.5" stop-color="#121821"/>
      <stop offset="1" stop-color="#0d1117"/>
    </linearGradient>
    <radialGradient id="glowWarm" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(138 104) rotate(48) scale(340)">
      <stop offset="0" stop-color="#f0883e" stop-opacity="0.42"/>
      <stop offset="1" stop-color="#f0883e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowGreen" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(408 436) rotate(-42) scale(320)">
      <stop offset="0" stop-color="#2ea043" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#2ea043" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="flame" x1="0.5" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#ffd33d"/>
      <stop offset="0.45" stop-color="#f0883e"/>
      <stop offset="1" stop-color="#ff6a5f"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512"${rx} fill="url(#bg)"/>
  <rect width="512" height="512"${rx} fill="url(#glowWarm)"/>
  <rect width="512" height="512"${rx} fill="url(#glowGreen)"/>
  ${ring}
  <g transform="translate(${tx} ${ty}) scale(${scale})">
    <path d="${FLAME_PATH}" fill="url(#flame)"/>
  </g>
</svg>`;
}

/**
 * Renders the icon as a PNG Response through next/og (satori + resvg),
 * so the repository stays free of binary assets while the manifest still
 * serves real PNG files (192 / 512 / maskable / apple-touch-icon).
 */
export function renderPwaIcon(
  size: number,
  variant: PwaIconVariant = "any"
): ImageResponse {
  const svg = buildIconSvg(variant);
  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dataUri} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size }
  );
}
