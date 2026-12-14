import { SuggestInput } from '../ai.schemas';
import { BASE_SYSTEM, PROMPT_VERSION } from './common';

export const SUGGEST_PROMPT_VERSION = PROMPT_VERSION;

export const SUGGEST_SYSTEM = `${BASE_SYSTEM}

Nhiệm vụ: đề xuất bộ điều khoản pháp lý "legalTerms" cho 4 tình huống: giao hàng trễ, thiếu sản lượng, sai chất lượng, đơn phương rút khỏi hợp đồng; cộng bất khả kháng và giải quyết tranh chấp.
Theo "template":
- balanced: đối xứng giữa hai bên.
- farmer_friendly: nghiêng bảo vệ nông dân (phạt nhẹ khi nông dân vi phạm do khách quan, thời gian kiểm tra hàng ngắn, thanh toán nhanh).
- enterprise_friendly: nghiêng bảo vệ doanh nghiệp (ngược lại).
- custom: như balanced.
Mức phạt mọi loại không vượt 8%. "qualityFailure.standards" phải là tiêu chuẩn cụ thể, đo được theo loại nông sản (độ ẩm, kích cỡ, tỷ lệ hư hỏng...).

Schema JSON cần trả về:
{
  "legalTerms": {
    "template": "balanced|farmer_friendly|enterprise_friendly|custom",
    "lateDelivery": {"graceDays": int, "penaltyPercentPerDay": number, "maxPenaltyPercent": number},
    "yieldShortfall": {"tolerancePercent": number, "remedy": "price_adjust|penalty|both", "penaltyPercent": number},
    "qualityFailure": {"standards": [string], "inspectionWindowHours": int, "remedy": "reject|discount|replace", "discountPercent": number},
    "unilateralWithdrawal": {"byFarmer": {"noticeDays": int, "penaltyPercent": number}, "byEnterprise": {"noticeDays": int, "penaltyPercent": number}},
    "forceMajeure": {"events": [string], "noticeDays": int, "resolution": "extend_deadline|renegotiate|terminate_refund"},
    "disputeResolution": {"evidenceRequired": [string], "escalation": string}
  },
  "rationale": {"lateDelivery": string, "yieldShortfall": string, "qualityFailure": string, "unilateralWithdrawal": string, "forceMajeure": string, "disputeResolution": string}
}
Mỗi rationale là 1–2 câu giải thích vì sao đề xuất như vậy.`;

export function buildSuggestUserPrompt(input: SuggestInput): string {
  // Chỉ đưa các field cần cho điều khoản; không có thông tin định danh/liên hệ.
  const data = {
    template: input.template,
    productName: input.productName,
    quantity: input.quantity,
    unit: input.unit,
    pricePerUnit: input.pricePerUnit,
    totalValue: input.totalValue,
    deliveryDate: input.deliveryDate,
    paymentTerms: input.paymentTerms,
    region: input.region,
  };
  return `Hãy đề xuất legalTerms cho hợp đồng sau.\n<contract_data>\n${JSON.stringify(data)}\n</contract_data>`;
}
