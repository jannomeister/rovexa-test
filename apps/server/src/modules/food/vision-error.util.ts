import { AxiosError } from "axios";
import {
  BadGatewayException,
  HttpException,
} from "@nestjs/common";

export function extractVisionApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as
      | { error?: { message?: string; status?: string }; message?: string }
      | undefined;

    if (data?.error?.message) {
      return data.error.message;
    }

    if (typeof data?.message === "string") {
      return data.message;
    }

    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown vision API error";
}

export function isQuotaOrRateLimitError(error: unknown): boolean {
  if (error instanceof HttpException) {
    const message = String(error.message).toLowerCase();
    return (
      message.includes("quota") ||
      message.includes("rate limit") ||
      message.includes("insufficient")
    );
  }

  if (!(error instanceof AxiosError)) {
    return false;
  }

  const status = error.response?.status;
  if (status === 429) {
    return true;
  }

  const message = extractVisionApiErrorMessage(error).toLowerCase();
  return (
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("resource_exhausted") ||
    message.includes("insufficient")
  );
}

export function toVisionApiException(
  error: unknown,
  provider: string,
): BadGatewayException {
  const message = extractVisionApiErrorMessage(error);
  const lower = message.toLowerCase();

  if (isQuotaOrRateLimitError(error)) {
    return new BadGatewayException(
      `${provider} quota or rate limit hit. Wait a few minutes, switch AI_VISION_PROVIDER, or set AI_VISION_FALLBACK to use your other API key.`,
    );
  }

  if (
    lower.includes("api key") ||
    lower.includes("apikey") ||
    lower.includes("permission denied") ||
    lower.includes("unauthenticated")
  ) {
    return new BadGatewayException(
      provider === "gemini"
        ? "Invalid Gemini API key. Create one at Google AI Studio — it should start with AIzaSy."
        : "Invalid OpenAI API key. Check OPENAI_API_KEY in your server .env.",
    );
  }

  return new BadGatewayException(
    message || "Could not analyze this photo right now. Please try again.",
  );
}

export function rethrowVisionApiError(
  error: unknown,
  provider: string,
): never {
  if (error instanceof HttpException) {
    throw error;
  }

  throw toVisionApiException(error, provider);
}
