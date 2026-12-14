// Rate limiting cho các endpoint nhạy cảm.
// Bảo vệ brute-force vào /auth/* (login, register, forgot-password, reset-password).
// Hiện dùng memory store — sang Redis khi deploy multi-instance.

import rateLimit from 'express-rate-limit';
import { AuthRequest } from '../types';
import { getAiConfig } from '../config/ai.config';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

// Login + refresh-token: rất nhạy cảm, giới hạn chặt theo IP
export const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Quá nhiều yêu cầu đăng nhập từ IP này. Vui lòng thử lại sau 15 phút.',
  },
});

// Register: ngăn spam tạo tài khoản hàng loạt
export const registerLimiter = rateLimit({
  windowMs: ONE_HOUR_MS,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Quá nhiều yêu cầu đăng ký từ IP này. Vui lòng thử lại sau 1 giờ.',
  },
});

// Password reset: hạn chế email-bombing
export const passwordResetLimiter = rateLimit({
  windowMs: ONE_HOUR_MS,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau 1 giờ.',
  },
});

// AI Contract Assistant: giới hạn theo USER (mặc định 20 request/giờ). Phải đặt SAU `protect`.
// Gọi LLM tốn tiền nên không thể tính theo IP (nhiều user chung IP, hoặc 1 user đổi IP).
export const aiLimiter = rateLimit({
  windowMs: ONE_HOUR_MS,
  limit: () => getAiConfig().maxRequestsPerHour,
  keyGenerator: (req) => (req as AuthRequest).user?.id ?? 'anonymous',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    message: 'Bạn đã dùng hết lượt AI trong giờ này. Vui lòng thử lại sau.',
  },
});
