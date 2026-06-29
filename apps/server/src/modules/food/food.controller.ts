import { Body, Controller, Post, Version } from "@nestjs/common";

import { AnalyzeFoodDto } from "./dto/analyze-food.dto";
import { FoodAnalysisResult, FoodService } from "./food.service";

@Controller("food")
export class FoodController {
  constructor(private readonly foodService: FoodService) {}

  @Post("analyze")
  @Version("1")
  analyze(@Body() dto: AnalyzeFoodDto): Promise<FoodAnalysisResult> {
    return this.foodService.analyzeImage(dto.imageBase64, dto.mimeType);
  }
}
