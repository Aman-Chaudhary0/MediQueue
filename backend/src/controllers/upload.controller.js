import { asyncHandler } from "../utils/asyncHandler.js";
import { ValidationError } from "../utils/errors.js";
import { uploadImageToImageKit } from "../utils/uploadImage.js";

// UPLOAD IMAGE
export const uploadImage = asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ValidationError("No file uploaded");
    }

    const imageUrl = await uploadImageToImageKit(req.file);

    return res.status(200).json({
      success: true,
      imageUrl,
    });
});
