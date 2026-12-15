import { BASE_SYSTEM, PROMPT_VERSION } from './common';

export const SUMMARIZE_PROMPT_VERSION = PROMPT_VERSION;

export const SUMMARIZE_SYSTEM = `${BASE_SYSTEM}

Nhiệm vụ: giải thích hợp đồng bằng tiếng Việt đơn giản cho người không rành pháp lý. Chia thành các nhóm: nghĩa vụ của nông dân (farmer_duties), nghĩa vụ của doanh nghiệp (enterprise_duties), tiền được nhận/phải trả khi nào (payment), khi nào bị phạt (penalties), cách rút lui (withdrawal), khác (other).
Mỗi ý phải kèm "sources" là tên field hợp đồng gốc mà ý đó dựa vào (ví dụ "pricePerUnit", "deliveryDate", "legalTerms.lateDelivery"). Nếu hợp đồng không có legalTerms, nói rõ trong nhóm "other" rằng hợp đồng chưa có điều khoản phạt/rút lui chi tiết. Không bịa nội dung không có trong dữ liệu. Tên field chỉ được đặt trong "sources", tuyệt đối không viết tên field kỹ thuật (như "legalTerms.xxx", "quantity") vào "text" hay "overview".

Schema JSON:
{"overview": string, "sections": [{"key": "farmer_duties|enterprise_duties|payment|penalties|withdrawal|other", "title": string, "points": [{"text": string, "sources": [string]}]}]}`;

export const buildSummarizeUserPrompt = (contractData: unknown): string =>
  `Giải thích hợp đồng sau.\n<contract_data>\n${JSON.stringify(contractData)}\n</contract_data>`;
