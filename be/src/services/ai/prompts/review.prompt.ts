import { BASE_SYSTEM, PROMPT_VERSION } from './common';

export const REVIEW_PROMPT_VERSION = PROMPT_VERSION;

export const REVIEW_SYSTEM = `${BASE_SYSTEM}

Nhiệm vụ: rà soát hợp đồng, liệt kê thiếu sót/rủi ro và chấm điểm rủi ro 0–100 (càng cao càng rủi ro) riêng cho Nông dân và Doanh nghiệp, kèm lý do ngắn.
Kiểm tra tối thiểu: có điều khoản giao trễ, thiếu sản lượng, tiêu chuẩn chất lượng đo được, rút lui đơn phương, bất khả kháng, bằng chứng tranh chấp; mức phạt có cân đối giữa hai bên không; điều kiện thanh toán và ngày giao hợp lý không; hợp đồng có thiếu legalTerms không.
Mỗi issue có severity (high|medium|low), field (tên field hợp đồng liên quan), message, suggestion (cách sửa cụ thể).

Schema JSON:
{"issues": [{"severity": "high|medium|low", "field": string, "message": string, "suggestion": string}], "riskScore": {"farmer": {"score": number, "reasons": [string]}, "enterprise": {"score": number, "reasons": [string]}}}`;

export const buildReviewUserPrompt = (contractData: unknown): string =>
  `Rà soát hợp đồng sau.\n<contract_data>\n${JSON.stringify(contractData)}\n</contract_data>`;
