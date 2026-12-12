// Zod schemas cho input/output của 3 endpoint AI.

import { z } from 'zod';
import { LEGAL_TEMPLATES, legalTermsSchema } from '../../schemas/legalTerms.schema';

// ----- suggest-terms -----
export const suggestInputSchema = z.object({
  productName: z.string().trim().min(1).max(120),
  quantity: z.number().positive(),
  unit: z.enum(['tan', 'ta', 'kg', 'thung']),
  pricePerUnit: z.number().min(0),
  totalValue: z.number().min(0).optional(),
  deliveryDate: z.string().trim().max(40).optional(),
  paymentTerms: z.enum(['50_50', '30_70', '100_delivery', '100_upfront', 'custom']).optional(),
  region: z.string().trim().max(120).optional(),
  template: z.enum(LEGAL_TEMPLATES).default('balanced'),
});
export type SuggestInput = z.infer<typeof suggestInputSchema>;

const rationaleText = z.string().trim().min(1).max(400);
export const suggestOutputSchema = z.object({
  legalTerms: legalTermsSchema,
  rationale: z.object({
    lateDelivery: rationaleText,
    yieldShortfall: rationaleText,
    qualityFailure: rationaleText,
    unilateralWithdrawal: rationaleText,
    forceMajeure: rationaleText,
    disputeResolution: rationaleText,
  }),
});
export type SuggestOutput = z.infer<typeof suggestOutputSchema>;

// ----- summarize -----
export const summarizeOutputSchema = z.object({
  overview: z.string().trim().min(1).max(800),
  sections: z
    .array(
      z.object({
        key: z.enum(['farmer_duties', 'enterprise_duties', 'payment', 'penalties', 'withdrawal', 'other']),
        title: z.string().trim().min(1).max(120),
        points: z
          .array(
            z.object({
              text: z.string().trim().min(1).max(500),
              // Trích dẫn field hợp đồng gốc, ví dụ "pricePerUnit", "legalTerms.lateDelivery".
              sources: z.array(z.string().trim().min(1).max(80)).max(6),
            })
          )
          .min(1)
          .max(8),
      })
    )
    .min(1)
    .max(8),
});
export type SummarizeOutput = z.infer<typeof summarizeOutputSchema>;

// ----- review -----
const riskSide = z.object({
  score: z.number().min(0).max(100),
  reasons: z.array(z.string().trim().min(1).max(300)).max(6),
});
export const reviewOutputSchema = z.object({
  issues: z
    .array(
      z.object({
        severity: z.enum(['high', 'medium', 'low']),
        field: z.string().trim().min(1).max(80),
        message: z.string().trim().min(1).max(500),
        suggestion: z.string().trim().min(1).max(500),
      })
    )
    .max(15),
  riskScore: z.object({ farmer: riskSide, enterprise: riskSide }),
});
export type ReviewOutput = z.infer<typeof reviewOutputSchema>;
