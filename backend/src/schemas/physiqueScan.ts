import { z } from "zod";

//defines the shape of the AI response

const MuscleGroupSchema = z.object({
  muscle: z.string(),
  visibility: z.enum(["clear", "partial", "not_visible"]),
  development: z.enum(["strong", "average", "needs_focus", "not_assessed"]),
  confidence: z.enum(["high", "medium", "low", "not_assessed"]),
  assessment: z.string(),
});

const RecommendationSchema = z.object({
  muscleGroup: z.string(),
  recommendation: z.string(),
  exercises: z.array(z.string()),
});

const ScanQualitySchema = z.object({
  usable: z.boolean(),
  issues: z.array(z.string()),
});

export const PhysiqueScanSchema = z.object({
  scanQuality: ScanQualitySchema,
  overallAssessment: z.string(),
  strongestAreas: z.array(z.string()),
  priorityAreas: z.array(z.string()),
  muscleGroups: z.array(MuscleGroupSchema),
  recommendations: z.array(RecommendationSchema),
});

export type PhysiqueScan = z.infer<typeof PhysiqueScanSchema>;
