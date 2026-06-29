export type ConfidenceLevel = "high" | "medium" | "low";

export interface FoodAnalysisResult {
  isFood: boolean;
  confidence: ConfidenceLevel;
  foodName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  message?: string;
}

export interface RawFoodResponse {
  isFood?: boolean;
  confidence?: ConfidenceLevel;
  foodName?: string;
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  message?: string;
}

export const ANALYSIS_PROMPT = `You are a nutrition assistant. Analyze the image and respond with JSON only.

Rules:
- If the image does not clearly show food or a meal, set isFood to false, confidence to "low", foodName to "", calories/proteinG/carbsG/fatG to 0, and message to a short explanation.
- If food is visible but hard to identify or portion size is unclear, set isFood to true, confidence to "low" or "medium", give your best estimate, and explain uncertainty in message.
- If food is clearly visible, set isFood to true with confidence "high" or "medium" and estimate calories and macros for the visible portion.
- calories, proteinG, carbsG, and fatG must be non-negative numbers (integers are fine).
- foodName should be a concise label like "Grilled chicken salad".

Respond with this exact JSON shape:
{
  "isFood": boolean,
  "confidence": "high" | "medium" | "low",
  "foodName": string,
  "calories": number,
  "proteinG": number,
  "carbsG": number,
  "fatG": number,
  "message": string
}`;

export function parseJsonResponse(content: string): RawFoodResponse {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  const jsonText = fenced?.[1]?.trim() ?? trimmed;
  return JSON.parse(jsonText) as RawFoodResponse;
}

export function normalizeFoodResult(raw: RawFoodResponse): FoodAnalysisResult {
  const confidence = raw.confidence ?? "low";
  const safeConfidence: ConfidenceLevel =
    confidence === "high" || confidence === "medium" ? confidence : "low";

  return {
    isFood: Boolean(raw.isFood),
    confidence: safeConfidence,
    foodName: typeof raw.foodName === "string" ? raw.foodName.trim() : "",
    calories: toNonNegativeNumber(raw.calories),
    proteinG: toNonNegativeNumber(raw.proteinG),
    carbsG: toNonNegativeNumber(raw.carbsG),
    fatG: toNonNegativeNumber(raw.fatG),
    message:
      typeof raw.message === "string" && raw.message.trim()
        ? raw.message.trim()
        : undefined,
  };
}

function toNonNegativeNumber(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.round(parsed);
}
