import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { aiLimiter } from '../middlewares/rateLimit.middleware';
import { suggestTerms, summarizeContract, reviewContract } from '../controllers/ai.controller';

const router = Router();

router.use(protect);
router.use(aiLimiter);

router.post('/contracts/suggest-terms', suggestTerms);
router.post('/contracts/:id/summarize', summarizeContract);
router.post('/contracts/:id/review', reviewContract);

export default router;
