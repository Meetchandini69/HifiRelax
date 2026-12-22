import { raw } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "./classifieds/middleware.js";
import { mediaBucket } from "../lib/mediaBucket.js";
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { authRouter } from "./classifieds/auth.js";
import { locationsRouter } from "./classifieds/locations.js";
import { profilesRouter } from "./classifieds/profiles.js";
import { settingsRouter } from "./classifieds/settings.js";
import { boostsRouter } from "./classifieds/boosts.js";
import { pageContentRouter } from "./classifieds/pageContent.js";
import { blogRouter } from "./classifieds/blog.js";

const router: IRouter = Router();

router.post("/media", requireAuth, raw({ type: "image/webp", limit: "5mb" }), async (req, res) => {
  const bytes = req.body;
  if (!Buffer.isBuffer(bytes) || bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString("ascii", 8, 12) !== "WEBP" ||
      !["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16))) {
    return res.status(400).json({ error: "A WebP image is required" });
  }
  const bucket = mediaBucket.getStore();
  if (!bucket) return res.status(503).json({ error: "Image uploads require the Cloudflare Worker with the MEDIA bucket bound" });
  const original = typeof req.query.filename === "string" ? req.query.filename : "";
  const basename = original.split(/[\\/]/).pop() || "";
  const stem = Array.from(basename.normalize("NFC").replace(/\.[^.]*$/, "")
    .replace(/[^\p{L}\p{M}\p{N} _.()-]+/gu, "-").trim()).slice(0, 100).join("").trim();
  const filename = (stem || "image") + ".webp";
  const folder = randomUUID();
  const key = folder + "/" + filename;
  await bucket.put(key, bytes, { httpMetadata: { contentType: "image/webp" } });
  return res.status(201).json({ path: "/api/media/" + folder + "/" + encodeURIComponent(filename) });
});

router.use(healthRouter);
router.use("/classifieds/auth", authRouter);
router.use("/classifieds/locations", locationsRouter);
router.use("/classifieds/profiles", profilesRouter);
router.use("/classifieds/settings", settingsRouter);
router.use("/classifieds/boosts", boostsRouter);
router.use("/classifieds/page-content", pageContentRouter);
router.use("/classifieds/blog", blogRouter);

export default router;
