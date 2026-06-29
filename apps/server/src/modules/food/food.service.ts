import { HttpService } from "@nestjs/axios";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import {
  EnvConfig,
  VisionProvider,
} from "../../common/config/env.config";
import { FoodAnalysisResult } from "./food-analysis.shared";
import { analyzeWithGemini, analyzeWithOpenAi } from "./food-vision.providers";
import { isQuotaOrRateLimitError } from "./vision-error.util";

export type { ConfidenceLevel, FoodAnalysisResult } from "./food-analysis.shared";

@Injectable()
export class FoodService {
  private readonly logger = new Logger(FoodService.name);

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  async analyzeImage(
    imageBase64: string,
    mimeType = "image/jpeg",
  ): Promise<FoodAnalysisResult> {
    const vision = this.config.get("vision", { infer: true });
    const sanitizedBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    try {
      return await this.analyzeWithProvider(
        vision.provider,
        sanitizedBase64,
        mimeType,
      );
    } catch (error) {
      const fallback = vision.fallback;
      const canFallback =
        fallback &&
        fallback !== vision.provider &&
        this.hasProviderKey(fallback) &&
        isQuotaOrRateLimitError(error);

      if (canFallback) {
        this.logger.warn(
          `${vision.provider} quota/rate limit hit, retrying with ${fallback}`,
        );
        return this.analyzeWithProvider(fallback, sanitizedBase64, mimeType);
      }

      throw error;
    }
  }

  private hasProviderKey(provider: VisionProvider): boolean {
    const vision = this.config.get("vision", { infer: true });
    return provider === "gemini"
      ? Boolean(vision.gemini.apiKey)
      : Boolean(vision.openai.apiKey);
  }

  private async analyzeWithProvider(
    provider: VisionProvider,
    imageBase64: string,
    mimeType: string,
  ): Promise<FoodAnalysisResult> {
    const vision = this.config.get("vision", { infer: true });

    if (provider === "gemini") {
      if (!vision.gemini.apiKey) {
        throw new InternalServerErrorException(
          "Gemini is selected but GEMINI_API_KEY is not configured.",
        );
      }

      return analyzeWithGemini(
        this.http,
        vision.gemini.apiKey,
        vision.gemini.model,
        imageBase64,
        mimeType,
      );
    }

    if (!vision.openai.apiKey) {
      throw new InternalServerErrorException(
        "OpenAI is selected but OPENAI_API_KEY is not configured.",
      );
    }

    return analyzeWithOpenAi(
      this.http,
      vision.openai.apiKey,
      vision.openai.model,
      imageBase64,
      mimeType,
    );
  }
}
