# PreOnic

Nền tảng kết nối Farmer và Enterprise theo mô hình bao tiêu, thanh toán Escrow, giải ngân theo Milestone.

## Chạy dự án

```powershell
# Backend (cổng 8080) — copy be/.env.example thành be/.env rồi điền giá trị
cd be; npm install; npm run dev

# Frontend (cổng 3000)
cd fe; npm install; npm start
```

## AI Contract Assistant

Trợ lý AI gợi ý điều khoản pháp lý (giao trễ, thiếu sản lượng, sai chất lượng, rút lui đơn phương, bất khả kháng, tranh chấp), giải thích hợp đồng bằng tiếng Việt đơn giản và rà soát rủi ro. **AI chỉ gợi ý**: người dùng xem, sửa rồi mới lưu; AI không ký, không sửa hợp đồng đã ký, không giải ngân.

**Cấu hình** (`be/.env`, xem `be/.env.example`): `LLM_PROVIDER` (`gemini` mặc định, hoặc `anthropic`), `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`, `LLM_MODEL` (bỏ trống để dùng model mặc định của provider), `LLM_TIMEOUT_MS`, `AI_MAX_REQUESTS_PER_HOUR` (mặc định 20/user). Gemini có gói miễn phí: lấy key tại https://aistudio.google.com/apikey.
Thiếu API key hoặc AI lỗi thì "AI đề xuất điều khoản" tự dùng bộ điều khoản mặc định theo mẫu (`be/src/constants/defaultLegalTerms.ts`), nên demo không bị chết. Tóm tắt/rà soát cần API key (trả 503 nếu chưa cấu hình).

**API** (tiền tố `/api/v1`, cần đăng nhập):

| Method | Path | Ghi chú |
|---|---|---|
| POST | `/ai/contracts/suggest-terms` | Trả `legalTerms`, `rationale`, `suggestion` (có chữ ký server) |
| POST | `/ai/contracts/:id/summarize` | Chỉ hai bên của hợp đồng (403 nếu không) |
| POST | `/ai/contracts/:id/review` | Chỉ hai bên của hợp đồng (403 nếu không) |

`POST /contracts` nhận thêm `legalTerms` (bản người dùng chốt) và `aiSuggestion` (bản AI đề xuất, lấy nguyên từ `suggestion`). Hai bản lưu riêng ở `legalTerms` và `aiAssist.lastSuggestion` để truy vết. Bản đề xuất có chữ ký HMAC nên client không tự bịa được.

**Guardrail**: mọi mức phạt bị chặn về trần 8% (`be/src/constants/legalLimits.ts`). Con số này tham chiếu Luật Thương mại 2005 và **cần người có chuyên môn pháp lý xác nhận trước khi dùng thật**. Dữ liệu gửi LLM không chứa tên, SĐT, email, địa chỉ, số tài khoản/CCCD (ghi chú tự do được che chuỗi số dài).

**Dữ liệu mẫu**: `npm run seed:ai-samples` (trong `be/`) in điều khoản cho thanh long, cà phê, lúa gạo.
**Test**: `npm test` (trong `be/`), file `src/__tests__/ai-contract-assistant.test.ts`.
