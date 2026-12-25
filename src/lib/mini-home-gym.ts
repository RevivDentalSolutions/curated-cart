/**
 * The mini gym article uses an owner-supplied before-photo panel saved in the
 * Studio's existing body field, not a public repository asset. Keep the
 * content marker and image validation private to this one article route.
 */
export const MINI_GYM_SLUG = 'aesthetic-mini-home-gym';
export const MINI_GYM_SEO_TITLE = 'Aesthetic Mini Home Gym Ideas for 2027 | The Curated Cart';
export const MINI_GYM_CONCEPT_ALT = 'AI-generated design concept of a neutral-toned mini Pilates and cycling studio on an upstairs landing';

const BEFORE_MARKER = /^BEFORE_IMAGE_DATA\s*:/i;
const PRODUCTS_MARKER = /^MINI_GYM_PRODUCTS_JSON\s*:/i;
const STORE_TAG = 'curatedcar0bb-20';
const MAX_IMAGE_BYTES = 700 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;

export function isMiniGymRasterDataUrl(value: string): boolean {
  if (value.length > MAX_BASE64_LENGTH + 32) return false;
  const matched = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!matched) return false;
  const [, mime, payload] = matched;
  if (payload.length % 4 !== 0 || payload.length > MAX_BASE64_LENGTH) return false;

  let bytes: string;
  try { bytes = atob(payload); } catch { return false; }
  if (bytes.length > MAX_IMAGE_BYTES || bytes.length < 12 || btoa(bytes) !== payload) return false;
  if (mime === 'jpeg') {
    return bytes.charCodeAt(0) === 0xff && bytes.charCodeAt(1) === 0xd8 && bytes.charCodeAt(2) === 0xff
      && bytes.charCodeAt(bytes.length - 2) === 0xff && bytes.charCodeAt(bytes.length - 1) === 0xd9;
  }
  return bytes.slice(0, 4) === 'RIFF'
    && new DataView(Uint8Array.from(bytes.slice(4, 8), (c) => c.charCodeAt(0)).buffer).getUint32(0, true) === bytes.length - 8
    && bytes.slice(8, 12) === 'WEBP'
    && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.slice(12, 16));
}

export function splitMiniGymBody(content: string) {
  const paragraphs: string[] = [];
  const beforeImages: string[] = [];
  let markerCount = 0;
  let productCount = 0;
  let products: MiniGymProduct[] | undefined;
  for (const line of content.split(/\r?\n/)) {
    const paragraph = line.trim();
    if (!paragraph) continue;
    if (BEFORE_MARKER.test(paragraph)) {
      markerCount++;
      const candidate = paragraph.replace(BEFORE_MARKER, '').trim();
      if (markerCount === 1 && isMiniGymRasterDataUrl(candidate)) beforeImages.push(candidate);
      continue;
    }
    if (PRODUCTS_MARKER.test(paragraph)) {
      productCount++;
      if (productCount === 1) products = parseMiniGymProductsJson(paragraph.replace(PRODUCTS_MARKER, '').trim()) || undefined;
      continue;
    }
    paragraphs.push(paragraph);
  }
  // Never display malformed/duplicate marker data as visible editorial copy.
  return { paragraphs, beforeImage: markerCount === 1 ? beforeImages[0] : undefined, products: productCount === 1 ? products : undefined };
}

/** Only show verified item-specific Amazon links instead of search links,
 * opaque short URLs, a placeholder, another merchant, or untagged links. */
export function verifiedMiniGymAmazonUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const exactProduct = /^(?:\/[a-z0-9_-]+)?\/dp\/[A-Z0-9]{10}(?:\/|$)/i.test(url.pathname)
      || /^\/gp\/product\/[A-Z0-9]{10}(?:\/|$)/i.test(url.pathname);
    const tag = url.searchParams.get('tag');
    if (url.protocol !== 'https:' || !['amazon.com', 'www.amazon.com'].includes(url.hostname)
      || url.username || url.password || url.port || !exactProduct
      || tag !== STORE_TAG || url.searchParams.getAll('tag').length !== 1) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export type MiniGymProduct = { name: string; asin: string; href: string; description: string; imageData?: string };
export function parseMiniGymProductsJson(value: string): MiniGymProduct[] | null {
  if (value.length > 1_500_000) return null;
  try {
    const records: unknown = JSON.parse(value);
    if (!Array.isArray(records) || !records.length || records.length > 24) return null;
    const seen = new Set<string>();
    const result: MiniGymProduct[] = [];
    for (const item of records) {
      if (!item || typeof item !== 'object' || typeof item.name !== 'string' ||
        !item.name.trim() || item.name.length > 180 || typeof item.asin !== 'string' ||
        !/^[A-Z0-9]{10}$/.test(item.asin) || seen.has(item.asin) ||
        typeof item.href !== 'string' || item.href.length > 2048 ||
        typeof item.description !== 'string' || !item.description.trim() || item.description.length > 400) return null;
      const href = verifiedMiniGymAmazonUrl(item.href);
      if (!href) return null;
      const url = new URL(href);
      const match = /\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/i.exec(url.pathname);
      if (match?.[1].toUpperCase() !== item.asin || url.searchParams.get('tag') !== STORE_TAG) return null;
      if (item.imageData !== undefined && (typeof item.imageData !== 'string' ||
        item.imageData.length > 140_000 || !isMiniGymRasterDataUrl(item.imageData))) return null;
      seen.add(item.asin);
      result.push({ name: item.name.trim(), asin: item.asin, href, description: item.description.trim(),
        ...(item.imageData ? { imageData: item.imageData } : {}) });
    }
    return result;
  } catch { return null; }
}
export function miniGymEditorialText(content: string): string {
  return content.split(/\r?\n/).filter((line) => !BEFORE_MARKER.test(line.trim()) && !PRODUCTS_MARKER.test(line.trim())).join('\n');
}
export function setMiniGymEditorialText(content: string, text: string): string {
  const markers = content.split(/\r?\n/).filter((line) => BEFORE_MARKER.test(line.trim()) || PRODUCTS_MARKER.test(line.trim()));
  return [text, ...markers].filter(Boolean).join('\n');
}
export function setMiniGymMedia(content: string, value: string): string | null {
  if (value.length > 2_500_000) return null;
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed.beforeImage !== 'string' || !isMiniGymRasterDataUrl(parsed.beforeImage)) return null;
    const products = parseMiniGymProductsJson(JSON.stringify(parsed.products));
    if (!products) return null;
    return [miniGymEditorialText(content), 'BEFORE_IMAGE_DATA: ' + parsed.beforeImage,
      'MINI_GYM_PRODUCTS_JSON: ' + JSON.stringify(products)].filter(Boolean).join('\n');
  } catch { return null; }
}
