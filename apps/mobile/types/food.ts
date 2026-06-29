export type ConfidenceLevel = 'high' | 'medium' | 'low';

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

export interface SavedMeal extends FoodAnalysisResult {
  id: string;
  savedAt: string;
}

export interface EditableMealFields {
  foodName: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export function toEditableFields(result: FoodAnalysisResult): EditableMealFields {
  return {
    foodName: result.foodName,
    calories: String(result.calories),
    proteinG: String(result.proteinG),
    carbsG: String(result.carbsG),
    fatG: String(result.fatG),
  };
}

export function parseEditableFields(fields: EditableMealFields): FoodAnalysisResult | null {
  const calories = Number(fields.calories);
  const proteinG = Number(fields.proteinG);
  const carbsG = Number(fields.carbsG);
  const fatG = Number(fields.fatG);

  if (!fields.foodName.trim()) {
    return null;
  }

  if ([calories, proteinG, carbsG, fatG].some((value) => !Number.isFinite(value) || value < 0)) {
    return null;
  }

  return {
    isFood: true,
    confidence: 'high',
    foodName: fields.foodName.trim(),
    calories: Math.round(calories),
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
  };
}
