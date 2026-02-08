import { WardrobeItem } from "../models/wardrobe";

export type WeatherCondition = "clear" | "cloudy" | "rain" | "wind" | "snow";
export type Occasion = "casual" | "uni" | "smart";

export interface Weather {
  tempC: number;
  condition: WeatherCondition;
}

export interface RecentOutfit {
  topId: string;
  bottomId: string;
  shoesId: string;
  outerwearId?: string;
}

export interface GeneratedOutfit {
  top: WardrobeItem;
  bottom: WardrobeItem;
  shoes: WardrobeItem;
  outerwear?: WardrobeItem;
}

export interface OutfitGenerationResult {
  outfit: GeneratedOutfit | null;
  reason: string;
}

const NEUTRAL_COLORS = ["black", "white", "grey", "navy", "beige", "brown"];
const LOUD_COLORS = ["red", "yellow", "purple", "pink", "green"];

function isNeutral(color: string): boolean {
  return NEUTRAL_COLORS.includes(color);
}

function isLoud(color: string): boolean {
  return LOUD_COLORS.includes(color);
}

function getFormalityRange(occasion: Occasion): { min: number; max: number } {
  switch (occasion) {
    case "casual":
      return { min: 1, max: 3 };
    case "uni":
      return { min: 2, max: 4 };
    case "smart":
      return { min: 3, max: 5 };
  }
}

function needsOuterwear(weather: Weather): boolean {
  return weather.tempC < 15 || ["rain", "wind", "snow"].includes(weather.condition);
}

function getWarmthPreference(weather: Weather): { min: number; max: number } {
  // Warmth preference based on weather condition:
  // Clear (sunny): 1-2
  // Cloudy: 2-3
  // Rain/Wind: 3-4
  // Snow: 4-5
  switch (weather.condition) {
    case "clear":
      return { min: 1, max: 2 };
    case "cloudy":
      return { min: 2, max: 3 };
    case "rain":
    case "wind":
      return { min: 3, max: 4 };
    case "snow":
      return { min: 4, max: 5 };
    default:
      return { min: 2, max: 3 }; // Default fallback
  }
}

function isPatterned(item: WardrobeItem): boolean {
  return item.pattern !== "solid";
}

function scoreOutfit(
  outfit: GeneratedOutfit,
  weather: Weather,
  occasion: Occasion,
  recentOutfits: RecentOutfit[]
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  const formalityRange = getFormalityRange(occasion);
  const warmthPref = getWarmthPreference(weather);

  // Formality fit
  const avgFormality = (outfit.top.formality + outfit.bottom.formality + outfit.shoes.formality) / 3;
  if (avgFormality >= formalityRange.min && avgFormality <= formalityRange.max) {
    score += 2;
    reasons.push("formality match");
  }

  // Warmth fit
  const items = [outfit.top, outfit.bottom, outfit.shoes, outfit.outerwear].filter(Boolean) as WardrobeItem[];
  const avgWarmth = items.reduce((sum, item) => sum + item.warmth, 0) / items.length;
  if (avgWarmth >= warmthPref.min && avgWarmth <= warmthPref.max) {
    score += 2;
    reasons.push("warmth appropriate");
  }

  // Color compatibility
  const colors = [outfit.top.colorPrimary, outfit.bottom.colorPrimary, outfit.shoes.colorPrimary];
  const neutralCount = colors.filter(isNeutral).length;
  const loudCount = colors.filter(isLoud).length;

  if (neutralCount >= 2) {
    score += 2;
    reasons.push("neutral palette");
  } else if (loudCount <= 1) {
    score += 1;
    reasons.push("balanced colors");
  } else {
    score -= 1;
    reasons.push("too many loud colors");
  }

  // Outerwear appropriateness
  if (needsOuterwear(weather) && outfit.outerwear) {
    score += 1;
    reasons.push("outerwear included");
  } else if (!needsOuterwear(weather) && !outfit.outerwear) {
    score += 1;
    reasons.push("no outerwear needed");
  }

  // Pattern check
  const patternCount = items.filter(isPatterned).length;
  if (patternCount > 1) {
    score -= 2;
    reasons.push("too many patterns");
  } else if (patternCount === 1) {
    reasons.push("one pattern accent");
  }

  // Avoid recent repeats
  const comboKey = `${outfit.top.id}-${outfit.bottom.id}-${outfit.shoes.id}-${outfit.outerwear?.id || "none"}`;
  const isRecent = recentOutfits.some((recent) => {
    const recentKey = `${recent.topId}-${recent.bottomId}-${recent.shoesId}-${recent.outerwearId || "none"}`;
    return recentKey === comboKey;
  });

  if (isRecent) {
    score -= 3;
    reasons.push("recently used");
  }

  return { score, reasons };
}

export function generateOutfit(
  wardrobeItems: WardrobeItem[],
  weather: Weather,
  occasion: Occasion,
  recentOutfits: RecentOutfit[] = []
): OutfitGenerationResult {
  // Filter active items
  const activeItems = wardrobeItems.filter((item) => item.isActive);

  // Separate by type
  const tops = activeItems.filter((item) => item.type === "top");
  const bottoms = activeItems.filter((item) => item.type === "bottom");
  const shoes = activeItems.filter((item) => item.type === "shoes");
  const outerwears = activeItems.filter((item) => item.type === "outerwear");

  // Check minimum requirements
  if (tops.length < 1 || bottoms.length < 1 || shoes.length < 1) {
    return {
      outfit: null,
      reason: "Not enough items: need at least 1 top, 1 bottom, and 1 pair of shoes",
    };
  }

  // Check if outerwear is needed and available
  const needsOuter = needsOuterwear(weather);
  if (needsOuter && outerwears.length === 0) {
    return {
      outfit: null,
      reason: "Outerwear needed but none available",
    };
  }

  // Filter by formality
  const formalityRange = getFormalityRange(occasion);
  const filteredTops = tops.filter((item) => item.formality >= formalityRange.min && item.formality <= formalityRange.max);
  const filteredBottoms = bottoms.filter((item) => item.formality >= formalityRange.min && item.formality <= formalityRange.max);
  const filteredShoes = shoes.filter((item) => item.formality >= formalityRange.min && item.formality <= formalityRange.max);
  const filteredOuterwears = outerwears.filter((item) => item.formality >= formalityRange.min && item.formality <= formalityRange.max);

  if (filteredTops.length === 0 || filteredBottoms.length === 0 || filteredShoes.length === 0) {
    return {
      outfit: null,
      reason: `No items match ${occasion} formality (${formalityRange.min}-${formalityRange.max})`,
    };
  }

  if (needsOuter && filteredOuterwears.length === 0) {
    return {
      outfit: null,
      reason: `No outerwear matches ${occasion} formality`,
    };
  }

  // Generate all possible combinations
  const combinations: GeneratedOutfit[] = [];

  for (const top of filteredTops) {
    for (const bottom of filteredBottoms) {
      for (const shoe of filteredShoes) {
        if (needsOuter) {
          for (const outerwear of filteredOuterwears) {
            combinations.push({ top, bottom, shoes: shoe, outerwear });
          }
        } else {
          combinations.push({ top, bottom, shoes: shoe });
        }
      }
    }
  }

  if (combinations.length === 0) {
    return {
      outfit: null,
      reason: "No valid outfit combinations found",
    };
  }

  // Score all combinations
  const scored = combinations.map((outfit) => {
    const { score, reasons } = scoreOutfit(outfit, weather, occasion, recentOutfits);
    return { outfit, score, reasons };
  });

  // Sort by score (highest first)
  scored.sort((a, b) => b.score - a.score);

  // Get best outfit
  const best = scored[0];
  const reason = best.reasons.join(", ") || "best match";

  return {
    outfit: best.outfit,
    reason: reason.charAt(0).toUpperCase() + reason.slice(1),
  };
}
