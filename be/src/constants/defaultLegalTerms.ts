// Bộ điều khoản mặc định theo template + hồ sơ theo loại nông sản.
// Dùng làm fallback khi LLM lỗi / thiếu API key để demo không bao giờ chết.
// Mọi giá trị phải nằm trong trần của legalLimits.ts.

import { LegalTemplate, LegalTerms } from '../schemas/legalTerms.schema';

type ConcreteTemplate = Exclude<LegalTemplate, 'custom'>;

const COMMON_EVIDENCE = [
  'Ảnh/video hàng hóa có ngày giờ',
  'Biên bản giao nhận hàng',
  'Kết quả kiểm định chất lượng (nếu có)',
  'Tin nhắn/trao đổi giữa hai bên trên PreOnic',
];
const COMMON_ESCALATION = 'Hai bên thương lượng trong 3 ngày; nếu không thống nhất thì Admin PreOnic xem xét bằng chứng và đưa ra phán quyết.';

const BASE: Record<ConcreteTemplate, LegalTerms> = {
  balanced: {
    template: 'balanced',
    lateDelivery: { graceDays: 3, penaltyPercentPerDay: 0.5, maxPenaltyPercent: 5 },
    yieldShortfall: { tolerancePercent: 5, remedy: 'price_adjust', penaltyPercent: 2 },
    qualityFailure: { standards: [], inspectionWindowHours: 48, remedy: 'discount', discountPercent: 10 },
    unilateralWithdrawal: {
      byFarmer: { noticeDays: 15, penaltyPercent: 5 },
      byEnterprise: { noticeDays: 15, penaltyPercent: 5 },
    },
    forceMajeure: {
      events: ['Thiên tai (bão, lũ, hạn hán)', 'Dịch bệnh trên cây trồng/vật nuôi', 'Thay đổi chính sách của nhà nước'],
      noticeDays: 3,
      resolution: 'renegotiate',
    },
    disputeResolution: { evidenceRequired: COMMON_EVIDENCE, escalation: COMMON_ESCALATION },
  },
  farmer_friendly: {
    template: 'farmer_friendly',
    lateDelivery: { graceDays: 5, penaltyPercentPerDay: 0.3, maxPenaltyPercent: 3 },
    yieldShortfall: { tolerancePercent: 10, remedy: 'price_adjust', penaltyPercent: 1 },
    qualityFailure: { standards: [], inspectionWindowHours: 24, remedy: 'discount', discountPercent: 5 },
    unilateralWithdrawal: {
      byFarmer: { noticeDays: 10, penaltyPercent: 3 },
      byEnterprise: { noticeDays: 30, penaltyPercent: 8 },
    },
    forceMajeure: {
      events: ['Thiên tai (bão, lũ, hạn hán)', 'Dịch bệnh trên cây trồng/vật nuôi', 'Sâu bệnh bùng phát', 'Thay đổi chính sách của nhà nước'],
      noticeDays: 5,
      resolution: 'extend_deadline',
    },
    disputeResolution: { evidenceRequired: COMMON_EVIDENCE, escalation: COMMON_ESCALATION },
  },
  enterprise_friendly: {
    template: 'enterprise_friendly',
    lateDelivery: { graceDays: 1, penaltyPercentPerDay: 1, maxPenaltyPercent: 8 },
    yieldShortfall: { tolerancePercent: 3, remedy: 'both', penaltyPercent: 5 },
    qualityFailure: { standards: [], inspectionWindowHours: 72, remedy: 'reject', discountPercent: 20 },
    unilateralWithdrawal: {
      byFarmer: { noticeDays: 30, penaltyPercent: 8 },
      byEnterprise: { noticeDays: 10, penaltyPercent: 3 },
    },
    forceMajeure: {
      events: ['Thiên tai nghiêm trọng được cơ quan chức năng xác nhận', 'Dịch bệnh được cơ quan chức năng công bố'],
      noticeDays: 2,
      resolution: 'terminate_refund',
    },
    disputeResolution: { evidenceRequired: COMMON_EVIDENCE, escalation: COMMON_ESCALATION },
  },
};

interface ProductProfile {
  keywords: string[];
  standards: string[];
  perishable: boolean;
}

// Hồ sơ theo loại nông sản — chỉ là gợi ý mặc định, người dùng luôn sửa được.
const PRODUCT_PROFILES: ProductProfile[] = [
  {
    keywords: ['thanh long', 'xoài', 'chuối', 'sầu riêng', 'vải', 'nhãn', 'bưởi', 'cam', 'dưa', 'rau', 'trái cây', 'trái'],
    perishable: true,
    standards: [
      'Quả đúng độ chín thu hoạch theo thỏa thuận, vỏ không dập nát',
      'Tỷ lệ quả hư hỏng/dập không quá 5% trọng lượng lô',
      'Phân loại kích cỡ đúng quy cách đã thống nhất',
    ],
  },
  {
    keywords: ['cà phê', 'ca phe', 'hồ tiêu', 'tiêu', 'điều', 'ca cao', 'cacao'],
    perishable: false,
    standards: [
      'Độ ẩm nhân không quá 12,5%',
      'Tỷ lệ hạt đen, vỡ, lép không quá 5%',
      'Tạp chất không quá 1%',
    ],
  },
  {
    keywords: ['lúa', 'gạo', 'ngô', 'bắp', 'sắn', 'khoai'],
    perishable: false,
    standards: [
      'Độ ẩm không quá 14%',
      'Tỷ lệ tấm/hạt gãy không quá 10% (với gạo)',
      'Không lẫn sâu mọt, nấm mốc; tạp chất không quá 1%',
    ],
  },
];

const GENERIC_STANDARDS = [
  'Hàng đúng chủng loại, quy cách đã ghi trong hợp đồng',
  'Không lẫn tạp chất, sâu bệnh, hư hỏng vượt mức thỏa thuận',
];

const normalize = (s: string) => s.toLowerCase().trim();

export function findProductProfile(productName?: string): ProductProfile | undefined {
  if (!productName) return undefined;
  const name = normalize(productName);
  return PRODUCT_PROFILES.find((p) => p.keywords.some((k) => name.includes(k)));
}

export function getDefaultLegalTerms(template: LegalTemplate, productName?: string): LegalTerms {
  const base: LegalTerms = JSON.parse(JSON.stringify(BASE[template === 'custom' ? 'balanced' : template]));
  base.template = template;

  const profile = findProductProfile(productName);
  base.qualityFailure.standards = profile ? [...profile.standards] : [...GENERIC_STANDARDS];

  if (profile?.perishable) {
    // Hàng tươi: ân hạn ngắn, kiểm tra hàng nhanh hơn, hao hụt cho phép lớn hơn.
    base.lateDelivery.graceDays = Math.min(base.lateDelivery.graceDays, 2);
    base.qualityFailure.inspectionWindowHours = Math.min(base.qualityFailure.inspectionWindowHours, 24);
    base.yieldShortfall.tolerancePercent = base.yieldShortfall.tolerancePercent + 3;
  }
  return base;
}
