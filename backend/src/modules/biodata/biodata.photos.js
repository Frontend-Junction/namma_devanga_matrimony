import sharp from "sharp";
import { MAX_PHOTO_BYTES, invalid } from "./biodata.validation.js";

const png = Buffer.from([137,80,78,71,13,10,26,10]);
export async function normalizePhoto(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b) || b.length < 1 || b.length > MAX_PHOTO_BYTES) {
    throw invalid("photos", "Each photo must be within 5 MB.");
  }
  const extension = /\.(jpe?g|png)$/i.exec(file.originalname ?? "")?.[1].toLowerCase();
  const expected = extension === "png" ? "png" : extension ? "jpeg" : null;
  const signature = b.subarray(0,8).equals(png) ? "png" :
    b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpeg" : null;
  if (!expected || expected !== signature || file.mimetype !== "image/" + expected) {
    throw invalid("photos", "Only genuine JPG, JPEG and PNG files are allowed.");
  }
  try {
    // Decode untrusted input, constrain dimensions; do not preserve EXIF/GPS or originals.
    const img = sharp(b, { limitInputPixels: 25_000_000, failOn: "warning" });
    const meta = await img.metadata();
    if (meta.format !== expected || !meta.width || !meta.height ||
        meta.width * meta.height > 25_000_000 || (meta.pages ?? 1) !== 1) throw new Error("Invalid image");
    let pipeline = img.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    pipeline = expected === "jpeg" ? pipeline.jpeg({ quality: 88 }) : pipeline.png({ compressionLevel: 9 });
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    if (data.length < 1 || data.length > MAX_PHOTO_BYTES) throw new Error("Output too large");
    return { mime_type: "image/" + expected, image_data: data, width: info.width, height: info.height };
  } catch {
    throw invalid("photos", "Image cannot be processed. Use a valid, smaller JPG or PNG.");
  }
}

export async function normalizePhotos(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > 3) throw invalid("photos", "Upload one to three photos.");
  const result = [];
  // Sequential decode prevents three expensive native operations in one request.
  for (const file of files) result.push(await normalizePhoto(file));
  return result;
}
