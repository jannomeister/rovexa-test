import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class AnalyzeFoodDto {
  @IsString()
  @IsNotEmpty()
  imageBase64!: string;

  @IsOptional()
  @IsString()
  @IsIn(["image/jpeg", "image/png", "image/webp", "image/gif"])
  mimeType?: string;
}
