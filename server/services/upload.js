import multer from "multer";
import { v2 as cloudinary } from "cloudinary";

const upload = multer({
  storage: multer.memoryStorage(), // keep the file in memory, no disk
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/png"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only JPG or PNG photos are allowed"));
  },
}).single("photo");

// Runs multer, and turns its errors into a clean 400 response
export function handleUpload(req, res, next) {
  upload(req, res, (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE" ? "Photo must be 5 MB or smaller" : err.message;
      return res.status(400).json({ message });
    }
    next();
  });
}

// Sends the photo to Cloudinary and returns its https URL
export function uploadProof(buffer) {
  // configured here (not at the top) so the .env values are loaded by now
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "gasqueue/proofs", resource_type: "image" },
      (error, result) => (error ? reject(error) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });
}