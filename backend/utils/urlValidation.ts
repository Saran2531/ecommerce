export function isSafeImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  // Allow relative local product/upload asset paths without directory traversal
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || /[\r\n\0]/.test(trimmed)) {
      return false;
    }
    return (
      trimmed.startsWith('/src/assets/images/') ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/uploads/')
    );
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeImageList(images: unknown, fallback = '/src/assets/images/product_smartphone_pro_1795055126893.jpg'): string[] {
  if (!Array.isArray(images)) return [fallback];
  const valid = images
    .filter((img): img is string => isSafeImageUrl(img))
    .map((img) => img.trim())
    .slice(0, 8);
  return valid.length > 0 ? valid : [fallback];
}

export function sanitizeSpecifications(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const result: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (count >= 30) break;
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const cleanKey = String(k).trim().slice(0, 60);
    const cleanVal = String(v ?? '').trim().slice(0, 200);
    if (cleanKey) {
      result[cleanKey] = cleanVal;
      count++;
    }
  }
  return result;
}
