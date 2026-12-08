import express from "express";
import upload from "../middlewares/upload.middleware.js";
import { uploadImage } from "../controllers/upload.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { authorizeRoles } from "../middlewares/role.middleware.js";
import { authenticatedApiRateLimiter } from "../middlewares/authRateLimit.middleware.js";

const router = express.Router();

router.post(
  "/image",
  protect,
  authenticatedApiRateLimiter,
  authorizeRoles("patient", "doctor", "admin"),
  upload.single("image"),
  uploadImage
);

export default router;
