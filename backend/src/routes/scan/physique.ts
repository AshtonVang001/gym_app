import { Hono } from "hono";
import { jwt } from "hono/jwt";
import OpenAI from "openai";
import { analyzePhysique } from "../../services/physiqueAnalyzer.js";
import logger from "../../utils/logger.js";

//HTTP layer: auth, input checks, calls the service

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const physiqueRoute = new Hono();

physiqueRoute.post(
  "/physique",
  jwt({ secret: process.env.ACCESS_SECRET!, alg: "HS256" }),
  async (c) => {
    const requestStart = Date.now();
    const payload = c.get("jwtPayload") as { sub?: string };

    try {
      const body = await c.req.parseBody();
      const parseBodyMs = Date.now() - requestStart;

      const scanId =
        typeof body["scan_id"] === "string" ? body["scan_id"] : undefined;
      const log = scanId ? logger.child({ scanId }) : logger;

      const image_front = body["image_front"];
      const image_right_side = body["image_right_side"];
      const image_left_side = body["image_left_side"];
      const image_back = body["image_back"];

      if (
        !image_front ||
        !(image_front instanceof File) ||
        !image_right_side ||
        !(image_right_side instanceof File) ||
        !image_left_side ||
        !(image_left_side instanceof File) ||
        !image_back ||
        !(image_back instanceof File)
      ) {
        return c.json(
          {
            success: false,
            message:
              "All four scan images are required (front, right side, left side, back).",
          },
          400,
        );
      }

      for (const [label, img] of [
        ["front", image_front],
        ["right side", image_right_side],
        ["left side", image_left_side],
        ["back", image_back],
      ] as const) {
        if (!ALLOWED_IMAGE_TYPES.has(img.type)) {
          return c.json(
            {
              success: false,
              message: `Invalid image type for ${label} image. Supported formats: JPEG, PNG, WebP.`,
            },
            400,
          );
        }
      }

      log.info(
        {
          user: payload.sub,
          timings: { parseBodyMs },
          imageSizes: {
            frontKB: Math.round(image_front.size / 1024),
            rightSideKB: Math.round(image_right_side.size / 1024),
            leftSideKB: Math.round(image_left_side.size / 1024),
            backKB: Math.round(image_back.size / 1024),
            totalKB: Math.round(
              (image_front.size +
                image_right_side.size +
                image_left_side.size +
                image_back.size) /
                1024,
            ),
          },
        },
        "physique scan: body parsed",
      );

      const bufferStart = Date.now();
      const [frontBuf, rightSideBuf, leftSideBuf, backBuf] = await Promise.all([
        image_front.arrayBuffer().then(Buffer.from),
        image_right_side.arrayBuffer().then(Buffer.from),
        image_left_side.arrayBuffer().then(Buffer.from),
        image_back.arrayBuffer().then(Buffer.from),
      ]);
      const bufferMs = Date.now() - bufferStart;

      log.info({ timings: { bufferMs } }, "physique scan: buffers ready");

      const analyzeStart = Date.now();
      const scan = await analyzePhysique(
        {
          front: frontBuf,
          rightSide: rightSideBuf,
          leftSide: leftSideBuf,
          back: backBuf,
        },
        {
          front: image_front.type,
          rightSide: image_right_side.type,
          leftSide: image_left_side.type,
          back: image_back.type,
        },
        scanId,
      );
      const analyzeMs = Date.now() - analyzeStart;
      const totalMs = Date.now() - requestStart;

      if (!scan.scanQuality.usable) {
        log.warn(
          {
            user: payload.sub,
            issues: scan.scanQuality.issues,
            timings: { parseBodyMs, bufferMs, analyzeMs, totalMs },
          },
          "physique scan rejected: image quality insufficient",
        );
        return c.json(
          {
            success: false,
            message: "Image quality insufficient.",
            issues: scan.scanQuality.issues,
          },
          422,
        );
      }

      // Strip scanQuality — it is internal and not part of the client-facing result
      const { scanQuality: _sq, ...scanData } = scan;

      log.info(
        {
          user: payload.sub,
          timings: { parseBodyMs, bufferMs, analyzeMs, totalMs },
        },
        "physique scan completed",
      );

      return c.json({ success: true, data: scanData }, 200);
    } catch (error) {
      const totalMs = Date.now() - requestStart;
      if (error instanceof OpenAI.APIError) {
        logger.error(
          {
            err: error,
            status: error.status,
            user: payload?.sub,
            timings: { totalMs },
          },
          "OpenAI API error during physique scan",
        );
        return c.json(
          { success: false, message: "AI analysis service unavailable." },
          502,
        );
      }

      logger.error(
        { err: error, user: payload?.sub, timings: { totalMs } },
        "physique scan error",
      );
      return c.json({ success: false, message: "Analysis failed." }, 500);
    }
  },
);
