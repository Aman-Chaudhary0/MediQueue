import multer from "multer";
import { ValidationError } from "../utils/errors.js";

const storage = multer.memoryStorage();
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return callback(new ValidationError("Only JPEG, PNG, and WebP images are allowed"));
    }

    callback(null, true);
  },
});

export default upload;