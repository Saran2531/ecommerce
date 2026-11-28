import { GoogleGenAI, Type } from '@google/genai';
import { StoredProduct } from '../config/db.ts';

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    })
  : null;

export interface ParsedSearchIntent {
  keywords: string[];
  category?: string;
  maxPrice?: number;
  minPrice?: number;
  sortBy?: 'price-asc' | 'price-desc' | 'rating' | 'popular';
  summary: string;
}

export async function parseNaturalLanguageSearch(
  query: string,
  categories: string[]
): Promise<ParsedSearchIntent> {
  const lower = query.toLowerCase();

  // Fast deterministic fallback parser
  const fallbackParse = (): ParsedSearchIntent => {
    const priceUnderMatch = lower.match(/(?:under|below|less than|upto|within)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*)/i);
    const priceAboveMatch = lower.match(/(?:above|over|more than)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*)/i);
    const maxPrice = priceUnderMatch ? Number(priceUnderMatch[1].replace(/,/g, '')) : undefined;
    const minPrice = priceAboveMatch ? Number(priceAboveMatch[1].replace(/,/g, '')) : undefined;

    const matchedCategory = categories.find((c) => lower.includes(c.toLowerCase()));
    const stopWords = new Set(['under', 'below', 'above', 'over', 'best', 'good', 'cheap', 'show', 'me', 'find', 'for', 'with', 'in', 'inr', 'rs', 'rupees', 'products', 'buy']);
    const keywords = lower
      .replace(/₹|\d[\d,]*/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    return {
      keywords,
      category: matchedCategory,
      maxPrice,
      minPrice,
      sortBy: lower.includes('cheap') || lower.includes('budget') ? 'price-asc' : lower.includes('best') || lower.includes('top') ? 'rating' : undefined,
      summary: `Showing results matching "${query}"`
    };
  };

  if (!ai) {
    return fallbackParse();
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Parse this Indian e-commerce shopping search query (prices in INR ₹): "${query}". Available categories: ${categories.join(', ')}.`,
      config: {
        systemInstruction: 'Extract search intent for an Indian e-commerce marketplace. Return structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            category: { type: Type.STRING },
            maxPrice: { type: Type.NUMBER },
            minPrice: { type: Type.NUMBER },
            sortBy: { type: Type.STRING },
            summary: { type: Type.STRING }
          }
        }
      }
    });

    const text = (response.text ?? '').trim();
    if (!text) return fallbackParse();
    const parsed = JSON.parse(text) as ParsedSearchIntent;
    return {
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      category: parsed.category && categories.includes(parsed.category) ? parsed.category : undefined,
      maxPrice: typeof parsed.maxPrice === 'number' && parsed.maxPrice > 0 ? parsed.maxPrice : undefined,
      minPrice: typeof parsed.minPrice === 'number' && parsed.minPrice > 0 ? parsed.minPrice : undefined,
      sortBy: parsed.sortBy,
      summary: parsed.summary || `Results for "${query}"`
    };
  } catch {
    return fallbackParse();
  }
}

export async function runShoppingAssistant(
  message: string,
  catalog: StoredProduct[],
  userOrdersSummary: string
): Promise<{ reply: string; recommendedProductIds: string[] }> {
  const catalogSummary = catalog
    .filter((p) => p.isAvailable)
    .map((p) => `[${p._id}] ${p.name} | Brand: ${p.brand} | Category: ${p.category} | Price: ₹${p.price} (MRP ₹${p.mrp}) | Rating: ${p.rating} | Stock: ${p.stock}`)
    .join('\n');

  const fallbackReply = () => {
    const q = message.toLowerCase();
    const matched = catalog
      .filter((p) =>
        p.isAvailable &&
        (p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          q.split(/\s+/).some((word) => word.length > 3 && (p.name.toLowerCase().includes(word) || p.description.toLowerCase().includes(word))))
      )
      .slice(0, 3);

    if (q.includes('return') || q.includes('refund') || q.includes('cancel')) {
      return {
        reply: 'You can cancel any order before it is shipped, or request a return within 7 days of delivery from your My Orders page. Refunds for Razorpay payments are processed within 3–5 business days.',
        recommendedProductIds: []
      };
    }

    if (q.includes('delivery') || q.includes('shipping') || q.includes('cod')) {
      return {
        reply: 'Delivery is FREE on all orders of ₹499 and above (₹40 standard fee below ₹499). Both Razorpay UPI/Card and Cash on Delivery (COD) are supported across India.',
        recommendedProductIds: []
      };
    }

    if (matched.length > 0) {
      return {
        reply: `Here are top matching products from BazaarKart in INR:\n${matched.map((m) => `• ${m.name} — ₹${m.price.toLocaleString('en-IN')} (${m.rating}★)`).join('\n')}`,
        recommendedProductIds: matched.map((m) => m._id)
      };
    }

    const topPicks = catalog.filter((p) => p.isTrending).slice(0, 3);
    return {
      reply: 'I can help you find products, compare prices in INR (₹), or answer order, shipping, and return questions. Here are some trending items right now:',
      recommendedProductIds: topPicks.map((p) => p._id)
    };
  };

  if (!ai) {
    return fallbackReply();
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Customer Query: "${message}"\n\nRecent Customer Orders:\n${userOrdersSummary || 'None'}\n\nLive BazaarKart Catalog:\n${catalogSummary}`,
      config: {
        systemInstruction:
          'You are BazaarKart Shopping & Support Assistant for an Indian e-commerce marketplace. All prices are in Indian Rupees (₹). Recommend only real products from the provided catalog using their exact _id values. Be concise, helpful, and transparent about return/shipping rules (Free delivery >= ₹499, ₹40 below; 7-day return window).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            recommendedProductIds: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        }
      }
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply?: string;
      recommendedProductIds?: string[];
    };

    const validIds = (parsed.recommendedProductIds || []).filter((id) =>
      catalog.some((p) => p._id === id)
    );

    return {
      reply: parsed.reply || fallbackReply().reply,
      recommendedProductIds: validIds.slice(0, 4)
    };
  } catch {
    return fallbackReply();
  }
}

export function getSimilarProducts(product: StoredProduct, catalog: StoredProduct[]): StoredProduct[] {
  return catalog
    .filter((p) => p._id !== product._id && p.isAvailable)
    .map((p) => {
      let score = 0;
      if (p.category === product.category) score += 5;
      if (p.brand === product.brand) score += 2;
      const priceDiffRatio = Math.abs(p.price - product.price) / Math.max(product.price, 1);
      if (priceDiffRatio < 0.4) score += 2;
      score += p.rating * 0.5;
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.product);
}
