import { renderPwaIcon, type PwaIconVariant } from "@/lib/pwa-icon";

export const dynamic = "force-static";

const ICONS: Record<string, { size: number; variant: PwaIconVariant }> = {
  "icon-192.png": { size: 192, variant: "any" },
  "icon-512.png": { size: 512, variant: "any" },
  "icon-maskable-512.png": { size: 512, variant: "maskable" },
};

export function generateStaticParams() {
  return Object.keys(ICONS).map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  const icon = ICONS[file];
  if (!icon) {
    return new Response("Not found", { status: 404 });
  }
  return renderPwaIcon(icon.size, icon.variant);
}
