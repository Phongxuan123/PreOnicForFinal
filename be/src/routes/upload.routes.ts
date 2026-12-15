import { Router, Request, Response } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { v2 as cloudinary } from 'cloudinary';

const router = Router();
router.use(protect);

// Config lúc xử lý request (không phải lúc import) vì server.ts gọi dotenv.config()
// sau khi import app, nên ở thời điểm import biến môi trường có thể chưa có.
let configured = false;
const ensureCloudinary = (): boolean => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) return false;
  if (!configured) {
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
    });
    configured = true;
  }
  return true;
};

// POST /upload — nhận file base64, đẩy lên Cloudinary, trả về secure_url
router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { fileName, fileData, fileType } = req.body;

    if (!fileName || !fileData) {
      res.status(400).json({ success: false, message: 'fileName và fileData là bắt buộc' });
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (fileType && !allowedTypes.includes(fileType)) {
      res.status(400).json({ success: false, message: 'Loại file không được hỗ trợ' });
      return;
    }

    const buffer = Buffer.from(fileData, 'base64');
    const maxSize = 5 * 1024 * 1024;
    if (buffer.length > maxSize) {
      res.status(400).json({ success: false, message: 'File quá lớn (tối đa 5MB)' });
      return;
    }

    if (!ensureCloudinary()) {
      res.status(503).json({ success: false, message: 'Dịch vụ lưu ảnh chưa được cấu hình' });
      return;
    }

    const resourceType = fileType === 'application/pdf' ? 'raw' : 'image';
    const dataUri = `data:${fileType || 'image/jpeg'};base64,${fileData}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'preonic',
      resource_type: resourceType,
      use_filename: false,
      unique_filename: true,
    });

    res.status(201).json({
      success: true,
      data: {
        url: result.secure_url,
        originalName: fileName,
        size: buffer.length,
      },
    });
  } catch (err) {
    console.error('[Upload Error]', err instanceof Error ? err.message : err);
    res.status(500).json({ success: false, message: 'Lỗi tải file lên' });
  }
});

export default router;
