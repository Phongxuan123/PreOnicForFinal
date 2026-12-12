// Trần số liệu pháp lý áp lên MỌI output của AI (guardrail bằng code, không dựa vào LLM).
//
// LƯU Ý: mức 8% tham chiếu Luật Thương mại 2005 (trần phạt vi phạm = 8% giá trị phần nghĩa vụ bị vi phạm).
// Đây chỉ là hằng số cấu hình; CẦN người có chuyên môn pháp lý xác nhận lại trước khi dùng thật.

import { LegalTerms } from '../schemas/legalTerms.schema';

export const LEGAL_LIMITS = {
  MAX_PENALTY_PERCENT: 8,
  MAX_DISCOUNT_PERCENT: 50,
} as const;

export interface ClampResult {
  terms: LegalTerms;
  /** Danh sách đường dẫn field đã bị chặn về trần, để log/hiển thị cho người dùng. */
  clamped: string[];
}

const cap = (value: number, max: number, path: string, clamped: string[]): number => {
  if (value > max) {
    clamped.push(path);
    return max;
  }
  return value;
};

export function clampLegalTerms(input: LegalTerms): ClampResult {
  const max = LEGAL_LIMITS.MAX_PENALTY_PERCENT;
  const clamped: string[] = [];
  const t: LegalTerms = JSON.parse(JSON.stringify(input));

  t.lateDelivery.maxPenaltyPercent = cap(t.lateDelivery.maxPenaltyPercent, max, 'lateDelivery.maxPenaltyPercent', clamped);
  t.lateDelivery.penaltyPercentPerDay = cap(
    t.lateDelivery.penaltyPercentPerDay,
    t.lateDelivery.maxPenaltyPercent,
    'lateDelivery.penaltyPercentPerDay',
    clamped
  );
  t.yieldShortfall.penaltyPercent = cap(t.yieldShortfall.penaltyPercent, max, 'yieldShortfall.penaltyPercent', clamped);
  t.unilateralWithdrawal.byFarmer.penaltyPercent = cap(
    t.unilateralWithdrawal.byFarmer.penaltyPercent, max, 'unilateralWithdrawal.byFarmer.penaltyPercent', clamped
  );
  t.unilateralWithdrawal.byEnterprise.penaltyPercent = cap(
    t.unilateralWithdrawal.byEnterprise.penaltyPercent, max, 'unilateralWithdrawal.byEnterprise.penaltyPercent', clamped
  );
  if (t.qualityFailure.discountPercent !== undefined) {
    t.qualityFailure.discountPercent = cap(
      t.qualityFailure.discountPercent, LEGAL_LIMITS.MAX_DISCOUNT_PERCENT, 'qualityFailure.discountPercent', clamped
    );
  }
  return { terms: t, clamped };
}
