import { isMiniGymRasterDataUrl, parseMiniGymProductsJson, type MiniGymProduct } from './mini-home-gym';

export const GARAGE_SLUG = 'diy-rolling-workbench-garage-organization';
export const GARAGE_SEO_TITLE = 'Garage Organization Ideas for 2027: DIY Workbench & Tote Storage | The Curated Cart';
export const GARAGE_SEO_DESCRIPTION = 'Transform an underused garage into an organized workshop with a DIY rolling workbench, a planned tote storage wall, and a simple seasonal label system.';
export const GARAGE_HERO_ALT = 'Actual black rolling workbench with warm wood countertop, shop vacuum, and two black storage cabinets';
export const GARAGE_GALLERY_SLOT = '[[GARAGE_BUILD_GALLERY]]';
export const GARAGE_CONCEPT_SLOT = '[[GARAGE_PLAN_CONCEPT]]';
export const GARAGE_RACK_SLOT = '[[GARAGE_HUSKY_LINK]]';
export const GARAGE_RACK_URL = 'https://www.homedepot.com/p/333939815';
const MARKER = /^GARAGE_MEDIA_JSON\s*:/i;
const MAX_PAYLOAD = 2_500_000;

export type GaragePhoto = { imageData: string; alt: string; caption: string };
export type GarageMedia = { gallery: GaragePhoto[]; concept: GaragePhoto; products: MiniGymProduct[] };

function photo(value: unknown): GaragePhoto | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.imageData !== 'string' || !isMiniGymRasterDataUrl(item.imageData)
      || typeof item.alt !== 'string' || !item.alt.trim() || item.alt.length > 230
      || typeof item.caption !== 'string' || !item.caption.trim() || item.caption.length > 350) return null;
  return { imageData: item.imageData, alt: item.alt.trim(), caption: item.caption.trim() };
}

export function parseGarageMedia(value: string): GarageMedia | null {
  if (value.length > MAX_PAYLOAD) return null;
  try {
    const data = JSON.parse(value);
    if (!data || !Array.isArray(data.gallery) || data.gallery.length !== 6) return null;
    const gallery = data.gallery.map(photo);
    const concept = photo(data.concept);
    const products = parseMiniGymProductsJson(JSON.stringify(data.products));
    if (gallery.some((p: GaragePhoto | null) => !p) || !concept || !products || products.length !== 8
        || products.some((p) => !p.imageData)) return null;
    return { gallery, concept, products };
  } catch { return null; }
}
export function splitGarageBody(content: string) {
  const paragraphs: string[] = [];
  let count = 0, media: GarageMedia | undefined;
  for (const line of content.split(/\r?\n/)) {
    const value = line.trim();
    if (!value) continue;
    if (MARKER.test(value)) {
      count++;
      if (count === 1) media = parseGarageMedia(value.replace(MARKER, '').trim()) || undefined;
    } else paragraphs.push(value);
  }
  return { paragraphs, media: count === 1 ? media : undefined };
}
export function garageEditorialText(content: string) {
  return content.split(/\r?\n/).filter((line) => !MARKER.test(line.trim())).join('\n');
}
export function setGarageEditorialText(content: string, text: string): string {
  const markers = content.split(/\r?\n/).filter((line) => MARKER.test(line.trim()));
  return [text, ...markers].filter(Boolean).join('\n');
}
export function setGarageMedia(content: string, payload: string): string | null {
  const media = parseGarageMedia(payload);
  if (!media) return null;
  return [garageEditorialText(content), 'GARAGE_MEDIA_JSON: ' + JSON.stringify(media)].filter(Boolean).join('\n');
}
