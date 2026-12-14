import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { AppError, asyncHandler } from '../middlewares/error.middleware';
import { AiService } from '../services/ai/ai.service';
import { suggestInputSchema } from '../services/ai/ai.schemas';

/** POST /api/v1/ai/contracts/suggest-terms */
export const suggestTerms = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const parsed = suggestInputSchema.safeParse(req.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new AppError(`Dữ liệu không hợp lệ (${first.path.join('.') || 'body'}): ${first.message}`, 400);
    }
    const data = await AiService.suggestTerms(parsed.data, req.user!.id);
    res.status(200).json({ success: true, status: 'success', data });
  }
);

/** POST /api/v1/ai/contracts/:id/summarize */
export const summarizeContract = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const data = await AiService.summarize(req.params.id, req.user!.id);
    res.status(200).json({ success: true, status: 'success', data });
  }
);

/** POST /api/v1/ai/contracts/:id/review */
export const reviewContract = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const data = await AiService.review(req.params.id, req.user!.id);
    res.status(200).json({ success: true, status: 'success', data });
  }
);
