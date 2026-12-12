/**
 * Bộ dữ liệu mẫu cho AI Contract Assistant (thanh long, cà phê, lúa gạo).
 *
 * Usage:  npm run seed:ai-samples
 * Không cần MongoDB. Có ANTHROPIC_API_KEY thì gọi AI thật, không có thì in điều khoản mặc định (fallback).
 */
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });
process.env.JWT_SECRET = process.env.JWT_SECRET || 'sample-only-secret';

import { AiService } from '../services/ai/ai.service';
import { SuggestInput } from '../services/ai/ai.schemas';

export const SAMPLE_INPUTS: SuggestInput[] = [
  { productName: 'Thanh long ruột đỏ', quantity: 5, unit: 'tan', pricePerUnit: 18000, totalValue: 90000000, paymentTerms: '50_50', region: 'Bình Thuận', template: 'balanced' },
  { productName: 'Cà phê Robusta nhân xanh', quantity: 10, unit: 'tan', pricePerUnit: 95000, totalValue: 950000000, paymentTerms: '30_70', region: 'Đắk Lắk', template: 'farmer_friendly' },
  { productName: 'Gạo ST25', quantity: 20, unit: 'tan', pricePerUnit: 22000, totalValue: 440000000, paymentTerms: '100_delivery', region: 'Sóc Trăng', template: 'enterprise_friendly' },
];

async function main() {
  for (const input of SAMPLE_INPUTS) {
    const res = await AiService.suggestTerms(input, 'sample-user');
    // eslint-disable-next-line no-console
    console.log(`\n=== ${input.productName} (${input.template}) — nguồn: ${res.source} ===`);
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(res.legalTerms, null, 2));
  }
}

if (require.main === module) {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  });
}
