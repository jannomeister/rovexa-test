import { HttpService } from "@nestjs/axios";
import { BadGatewayException } from "@nestjs/common";
import { firstValueFrom } from "rxjs";

import {
  ANALYSIS_PROMPT,
  FoodAnalysisResult,
  normalizeFoodResult,
  parseJsonResponse,
} from "./food-analysis.shared";
import { rethrowVisionApiError } from "./vision-error.util";

export async function analyzeWithOpenAi(
  http: HttpService,
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType: string,
): Promise<FoodAnalysisResult> {
  try {
    const { data } = await firstValueFrom(
      http.post<{
        choices?: Array<{ message?: { content?: string } }>;
      }>(
        "https://api.openai.com/v1/chat/completions",
        {
          model,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: ANALYSIS_PROMPT },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:${mimeType};base64,${imageBase64}`,
                  },
                },
              ],
            },
          ],
          max_tokens: 400,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          timeout: 45000,
        },
      ),
    );

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new BadGatewayException(
        "The vision model returned an empty response. Please try another photo.",
      );
    }

    return normalizeFoodResult(parseJsonResponse(content));
  } catch (error) {
    rethrowVisionApiError(error, "openai");
  }
}

export async function analyzeWithGemini(
  http: HttpService,
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType: string,
): Promise<FoodAnalysisResult> {
  try {
    const { data } = await firstValueFrom(
      http.post<{
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      }>(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          contents: [
            {
              parts: [
                { text: ANALYSIS_PROMPT },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 400,
          },
        },
        {
          params: { key: apiKey },
          headers: { "Content-Type": "application/json" },
          timeout: 45000,
        },
      ),
    );

    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) {
      throw new BadGatewayException(
        "The vision model returned an empty response. Please try another photo.",
      );
    }

    return normalizeFoodResult(parseJsonResponse(content));
  } catch (error) {
    rethrowVisionApiError(error, "gemini");
  }
}
