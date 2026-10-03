import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import {
  PhysiqueScanSchema,
  type PhysiqueScan,
} from "../schemas/physiqueScan.js";
import logger from "../utils/logger.js";
import {
  getPreprocessConfig,
  preprocessImage,
} from "./imagePreprocessor.js";

//all OpenAI logic lives here, nothing else touches it - only file that knows OpenAI
const client = new OpenAI();

const SYSTEM_PROMPT = `You are a physique analysis assistant that evaluates visible muscular development across multiple fitness photos.

You will receive four labeled images: FRONT VIEW, RIGHT SIDE VIEW, LEFT SIDE VIEW, and BACK VIEW.

QUALITY ASSESSMENT (evaluate this first, before analyzing):
Determine whether the photos are suitable for reliable analysis.

Set scanQuality.usable to false if ANY photo has a severe quality problem:
- Severely underexposed — too dark to distinguish muscle definition
- Strong backlighting that silhouettes the body against a bright background
- Major body region significantly cropped (a cut-off hand or foot is fine — missing torso or legs is not)
- Severe blur that makes muscle definition impossible to assess
- Clearly wrong angle submitted (e.g., a second front-facing photo where the back view is expected)

Minor imperfections — slightly suboptimal lighting, a small angle deviation, partially visible extremities — should NOT trigger a quality failure. Assess what you can and note limitations per muscle.

When writing issues, always reference the specific angle: "Front: ...", "Right Side: ...", "Left Side: ...", "Back: ..."
If all photos are acceptable, set scanQuality.usable to true and scanQuality.issues to [].
If scanQuality.usable is false, set all 10 muscleGroups to visibility "not_visible" — do not attempt a physique assessment.

STRICT RULES:
1. Use all provided views when assessing each muscle group. A muscle visible in any view can be assessed.
2. If a muscle is not visible in any of the four views, set visibility to "not_visible", development to "not_assessed", confidence to "not_assessed", and assessment to "Not visible in any provided view."
3. Never diagnose or reference medical conditions.
4. Never state or estimate body fat percentage, exact measurements, or any metric that cannot be reliably determined from photos alone.
5. Lighting, clothing, pump, and camera angle can significantly affect how a muscle appears. Account for this — do not over-penalize a muscle that may look underdeveloped due to poor lighting or an unflattering angle.
6. Assess only visible muscular development, symmetry, and proportions.
7. Be objective, specific, and constructive. Avoid vague language.

MUSCLE GROUPS TO ASSESS (always include all 10 entries):
chest, shoulders, biceps, triceps, lats, traps, abs, quadriceps, hamstrings, calves

VISIBILITY DEFINITIONS:
- "clear": The muscle is fully exposed in at least one view and can be assessed with confidence.
- "partial": The muscle is visible in at least one view but lighting, clothing, or camera angle limits a complete assessment.
- "not_visible": The muscle cannot be seen in any of the four provided views (front, right side, left side, back).

DEVELOPMENT DEFINITIONS (apply only when visibility is "clear" or "partial"):
- "strong": Well-developed, clearly above average relative to the rest of the visible physique.
- "average": Adequately developed for a fitness-conscious individual.
- "needs_focus": Noticeably underdeveloped relative to other visible muscle groups.
- "not_assessed": Use only when visibility is "not_visible". Do not use for any visible muscle.

CONFIDENCE DEFINITIONS:
- "high": Assessment is based on a clear, well-lit view with minimal limiting factors.
- "medium": Assessment is reasonable but limited by partial visibility, moderate shadows, clothing, or an imperfect angle.
- "low": The muscle is technically visible but conditions (lighting, pose, angle, clothing) severely limit reliability. The assessment is speculative.
- "not_assessed": Use only when visibility is "not_visible".

Confidence reflects how certain you are of the assessment — not how developed the muscle is. A strong muscle in poor lighting may warrant low confidence.

OUTPUT RULES:
- overallAssessment: 2-3 sentences summarizing what is visible across all four views. Do not speculate about muscles that are not shown.
- strongestAreas: list only muscle names rated "strong" with confidence "high" or "medium". Do not include low-confidence assessments.
- priorityAreas: list only muscle names rated "needs_focus" with confidence "high" or "medium". Do not include low-confidence assessments.
- muscleGroups: include all 10 muscles. Set visibility, development, and confidence accurately. For not_visible muscles, set development and confidence to "not_assessed".
- recommendations: provide recommendations only for muscles rated "needs_focus" or "average" with confidence "high" or "medium". Include 2-4 specific exercises per recommendation.`;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

interface ImageInput {
  buffer: Buffer;
  mimeType: string;
}

function toDataUrl(input: ImageInput): string {
  const base64 = input.buffer.toString("base64");
  return `data:${input.mimeType};base64,${base64}`;
}

export async function analyzePhysique(
  images: { front: Buffer; rightSide: Buffer; leftSide: Buffer; back: Buffer },
  mimeTypes: {
    front: string;
    rightSide: string;
    leftSide: string;
    back: string;
  },
  scanId?: string,
): Promise<PhysiqueScan> {
  const log = scanId ? logger.child({ scanId }) : logger;

  for (const [label, mimeType] of Object.entries(mimeTypes)) {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new Error(`Unsupported image type for ${label}: ${mimeType}`);
    }
  }

  const preprocessConfig = getPreprocessConfig();
  const preprocessStart = Date.now();
  const [frontProc, rightSideProc, leftSideProc, backProc] = await Promise.all([
    preprocessImage(images.front, preprocessConfig),
    preprocessImage(images.rightSide, preprocessConfig),
    preprocessImage(images.leftSide, preprocessConfig),
    preprocessImage(images.back, preprocessConfig),
  ]);
  const preprocessMs = Date.now() - preprocessStart;

  const encodeStart = Date.now();
  const frontUrl = toDataUrl({ buffer: frontProc.buffer, mimeType: frontProc.mimeType });
  const rightSideUrl = toDataUrl({ buffer: rightSideProc.buffer, mimeType: rightSideProc.mimeType });
  const leftSideUrl = toDataUrl({ buffer: leftSideProc.buffer, mimeType: leftSideProc.mimeType });
  const backUrl = toDataUrl({ buffer: backProc.buffer, mimeType: backProc.mimeType });
  const encodeMs = Date.now() - encodeStart;

  const payloadKB = Math.round(
    (frontUrl.length +
      rightSideUrl.length +
      leftSideUrl.length +
      backUrl.length) /
      1024,
  );

  log.info(
    {
      timings: { preprocessMs, encodeMs },
      preprocess: {
        enabled: preprocessConfig.enabled,
        maxDimension: preprocessConfig.enabled ? preprocessConfig.maxDimension : undefined,
        jpegQuality: preprocessConfig.enabled ? preprocessConfig.jpegQuality : undefined,
        images: {
          front: {
            originalDimension: frontProc.originalDimension,
            processedDimension: frontProc.processedDimension,
            originalKB: frontProc.originalKB,
            processedKB: frontProc.processedKB,
          },
          rightSide: {
            originalDimension: rightSideProc.originalDimension,
            processedDimension: rightSideProc.processedDimension,
            originalKB: rightSideProc.originalKB,
            processedKB: rightSideProc.processedKB,
          },
          leftSide: {
            originalDimension: leftSideProc.originalDimension,
            processedDimension: leftSideProc.processedDimension,
            originalKB: leftSideProc.originalKB,
            processedKB: leftSideProc.processedKB,
          },
          back: {
            originalDimension: backProc.originalDimension,
            processedDimension: backProc.processedDimension,
            originalKB: backProc.originalKB,
            processedKB: backProc.processedKB,
          },
        },
      },
      payloadKB,
      model: "gpt-4o",
      detail: "auto",
    },
    "physique scan: base64 encoded, sending to OpenAI",
  );

  const openaiStart = Date.now();
  const response = await client.responses.parse({
    model: "gpt-4o",
    input: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Analyze the physique visible across these four labeled views.",
          },
          { type: "input_text", text: "FRONT VIEW:" },
          { type: "input_image", image_url: frontUrl, detail: "auto" },
          { type: "input_text", text: "RIGHT SIDE VIEW:" },
          { type: "input_image", image_url: rightSideUrl, detail: "auto" },
          { type: "input_text", text: "LEFT SIDE VIEW:" },
          { type: "input_image", image_url: leftSideUrl, detail: "auto" },
          { type: "input_text", text: "BACK VIEW:" },
          { type: "input_image", image_url: backUrl, detail: "auto" },
        ],
      },
    ],
    text: {
      format: zodTextFormat(PhysiqueScanSchema, "physique_scan"),
    },
  });
  const openaiMs = Date.now() - openaiStart;

  log.info(
    {
      timings: { openaiMs },
      usage: response.usage
        ? {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
          }
        : undefined,
    },
    "physique scan: OpenAI response received",
  );

  if (!response.output_parsed) {
    throw new Error("OpenAI returned no structured output");
  }

  return response.output_parsed;
}
