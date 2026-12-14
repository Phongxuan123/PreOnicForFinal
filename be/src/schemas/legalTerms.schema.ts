// Schema zod dùng chung cho `legalTerms` (điều khoản pháp lý của hợp đồng).
// Dùng ở 3 nơi: validate output của LLM, validate body khi tạo hợp đồng, và suy ra type TypeScript.

import { z } from 'zod';

export const LEGAL_TEMPLATES = ['balanced', 'farmer_friendly', 'enterprise_friendly', 'custom'] as const;
export type LegalTemplate = (typeof LEGAL_TEMPLATES)[number];

const percent = z.number().min(0).max(100);
const days = z.number().int().min(0).max(365);
const hours = z.number().int().min(0).max(24 * 30);
const shortText = z.string().trim().min(1).max(300);
const textList = z.array(shortText).max(20);

const withdrawalSide = z.object({ noticeDays: days, penaltyPercent: percent });

export const legalTermsSchema = z.object({
  template: z.enum(LEGAL_TEMPLATES),
  lateDelivery: z.object({
    graceDays: days,
    penaltyPercentPerDay: percent,
    maxPenaltyPercent: percent,
  }),
  yieldShortfall: z.object({
    tolerancePercent: percent,
    remedy: z.enum(['price_adjust', 'penalty', 'both']),
    penaltyPercent: percent,
  }),
  qualityFailure: z.object({
    standards: textList,
    inspectionWindowHours: hours,
    remedy: z.enum(['reject', 'discount', 'replace']),
    discountPercent: percent.optional(),
  }),
  unilateralWithdrawal: z.object({
    byFarmer: withdrawalSide,
    byEnterprise: withdrawalSide,
  }),
  forceMajeure: z.object({
    events: textList,
    noticeDays: days,
    resolution: z.enum(['extend_deadline', 'renegotiate', 'terminate_refund']),
  }),
  disputeResolution: z.object({
    evidenceRequired: textList,
    escalation: z.string().trim().min(1).max(500),
  }),
});

export type LegalTerms = z.infer<typeof legalTermsSchema>;
