import sharp from "sharp";

export interface PreprocessConfig {
  enabled: boolean;
  maxDimension: number; // longest side in px
  jpegQuality: number;  // 1–100
}

export interface PreprocessResult {
  buffer: Buffer;
  mimeType: string;
  originalDimension: { width: number; height: number };
  processedDimension: { width: number; height: number };
  originalKB: number;
  processedKB: number;
}

export function getPreprocessConfig(): PreprocessConfig {
  const enabled = process.env.IMAGE_PREPROCESS_ENABLED === "true";
  const maxDimension = parseInt(process.env.IMAGE_MAX_DIMENSION ?? "1280", 10);
  const jpegQuality = parseInt(process.env.IMAGE_JPEG_QUALITY ?? "85", 10);
  return { enabled, maxDimension, jpegQuality };
}

export async function preprocessImage(
  input: Buffer,
  config: PreprocessConfig,
): Promise<PreprocessResult> {
  const originalKB = Math.round(input.byteLength / 1024);
  const meta = await sharp(input).metadata();
  const originalWidth = meta.width ?? 0;
  const originalHeight = meta.height ?? 0;

  if (!config.enabled) {
    return {
      buffer: input,
      mimeType: "image/jpeg",
      originalDimension: { width: originalWidth, height: originalHeight },
      processedDimension: { width: originalWidth, height: originalHeight },
      originalKB,
      processedKB: originalKB,
    };
  }

  const processed = await sharp(input)
    .resize({
      width: config.maxDimension,
      height: config.maxDimension,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: config.jpegQuality })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: processed.data,
    mimeType: "image/jpeg",
    originalDimension: { width: originalWidth, height: originalHeight },
    processedDimension: {
      width: processed.info.width,
      height: processed.info.height,
    },
    originalKB,
    processedKB: Math.round(processed.info.size / 1024),
  };
}
