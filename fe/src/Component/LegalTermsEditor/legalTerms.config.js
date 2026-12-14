// Mô tả form điều khoản pháp lý. Dùng chung cho trang tạo hợp đồng và hiển thị ở trang khác.

export const AI_DISCLAIMER =
  'Gợi ý tham khảo do AI tạo, không phải tư vấn pháp lý. Vui lòng đọc kỹ trước khi ký.';

export const MAX_PENALTY_PERCENT = 8; // khớp be/src/constants/legalLimits.ts

export const TEMPLATES = [
  { key: 'balanced', label: 'Cân bằng', hint: 'Công bằng cho hai bên' },
  { key: 'farmer_friendly', label: 'Ưu tiên nông dân', hint: 'Phạt nhẹ, kiểm hàng nhanh' },
  { key: 'enterprise_friendly', label: 'Ưu tiên doanh nghiệp', hint: 'Phạt cao hơn, kiểm hàng kỹ' },
  { key: 'custom', label: 'Tự tùy chỉnh', hint: 'Bắt đầu từ mẫu rồi tự sửa' },
];

const REMEDY_YIELD = [
  { value: 'price_adjust', label: 'Điều chỉnh giá theo sản lượng thực' },
  { value: 'penalty', label: 'Phạt' },
  { value: 'both', label: 'Điều chỉnh giá và phạt' },
];
const REMEDY_QUALITY = [
  { value: 'reject', label: 'Từ chối nhận hàng' },
  { value: 'discount', label: 'Giảm giá' },
  { value: 'replace', label: 'Đổi hàng khác' },
];
const RESOLUTION_FM = [
  { value: 'extend_deadline', label: 'Gia hạn thời gian giao' },
  { value: 'renegotiate', label: 'Hai bên thương lượng lại' },
  { value: 'terminate_refund', label: 'Chấm dứt và hoàn tiền' },
];

const pen = (path, label) => ({ path, label, type: 'number', suffix: '%', max: MAX_PENALTY_PERCENT, hint: `Tối đa ${MAX_PENALTY_PERCENT}%` });

export const GROUPS = [
  {
    key: 'lateDelivery',
    title: 'Giao hàng trễ',
    fields: [
      { path: 'lateDelivery.graceDays', label: 'Số ngày ân hạn', type: 'number', suffix: 'ngày' },
      pen('lateDelivery.penaltyPercentPerDay', 'Phạt mỗi ngày trễ (% giá trị lô trễ)'),
      pen('lateDelivery.maxPenaltyPercent', 'Mức phạt tối đa'),
    ],
  },
  {
    key: 'yieldShortfall',
    title: 'Thiếu sản lượng',
    fields: [
      { path: 'yieldShortfall.tolerancePercent', label: 'Sai lệch cho phép', type: 'number', suffix: '%', max: 100 },
      { path: 'yieldShortfall.remedy', label: 'Cách xử lý', type: 'select', options: REMEDY_YIELD },
      pen('yieldShortfall.penaltyPercent', 'Mức phạt (nếu có)'),
    ],
  },
  {
    key: 'qualityFailure',
    title: 'Sai chất lượng',
    fields: [
      { path: 'qualityFailure.standards', label: 'Tiêu chuẩn chất lượng (mỗi dòng một tiêu chuẩn)', type: 'lines', full: true },
      { path: 'qualityFailure.inspectionWindowHours', label: 'Thời gian kiểm tra sau khi giao', type: 'number', suffix: 'giờ' },
      { path: 'qualityFailure.remedy', label: 'Cách xử lý', type: 'select', options: REMEDY_QUALITY },
      { path: 'qualityFailure.discountPercent', label: 'Mức giảm giá (nếu chọn giảm giá)', type: 'number', suffix: '%', max: 50 },
    ],
  },
  {
    key: 'unilateralWithdrawal',
    title: 'Đơn phương rút khỏi hợp đồng',
    fields: [
      { path: 'unilateralWithdrawal.byFarmer.noticeDays', label: 'Nông dân báo trước', type: 'number', suffix: 'ngày' },
      pen('unilateralWithdrawal.byFarmer.penaltyPercent', 'Nông dân rút: mức phạt'),
      { path: 'unilateralWithdrawal.byEnterprise.noticeDays', label: 'Doanh nghiệp báo trước', type: 'number', suffix: 'ngày' },
      pen('unilateralWithdrawal.byEnterprise.penaltyPercent', 'Doanh nghiệp rút: mức phạt'),
    ],
  },
  {
    key: 'forceMajeure',
    title: 'Bất khả kháng',
    fields: [
      { path: 'forceMajeure.events', label: 'Sự kiện được coi là bất khả kháng (mỗi dòng một sự kiện)', type: 'lines', full: true },
      { path: 'forceMajeure.noticeDays', label: 'Báo cho bên kia trong', type: 'number', suffix: 'ngày' },
      { path: 'forceMajeure.resolution', label: 'Cách xử lý', type: 'select', options: RESOLUTION_FM },
    ],
  },
  {
    key: 'disputeResolution',
    title: 'Giải quyết tranh chấp',
    fields: [
      { path: 'disputeResolution.evidenceRequired', label: 'Bằng chứng cần có (mỗi dòng một loại)', type: 'lines', full: true },
      { path: 'disputeResolution.escalation', label: 'Quy trình', type: 'text', full: true },
    ],
  },
];

export const getIn = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

export const setIn = (obj, path, value) => {
  const keys = path.split('.');
  const clone = Array.isArray(obj) ? [...obj] : { ...obj };
  let cur = clone;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else {
      cur[k] = Array.isArray(cur[k]) ? [...cur[k]] : { ...(cur[k] || {}) };
      cur = cur[k];
    }
  });
  return clone;
};

export const isSame = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Đếm số field người dùng đã sửa so với bản AI đề xuất. */
export const countChanges = (terms, suggested) => {
  if (!terms || !suggested) return 0;
  return GROUPS.flatMap((g) => g.fields).filter((f) => !isSame(getIn(terms, f.path), getIn(suggested, f.path))).length;
};

/** Tóm tắt ngắn để hiện ở bước "Xem xét". */
export const summarizeTerms = (t) => {
  if (!t) return [];
  const wd = t.unilateralWithdrawal;
  return [
    ['Giao trễ', `ân hạn ${t.lateDelivery.graceDays} ngày, phạt ${t.lateDelivery.penaltyPercentPerDay}%/ngày (tối đa ${t.lateDelivery.maxPenaltyPercent}%)`],
    ['Thiếu sản lượng', `cho phép lệch ${t.yieldShortfall.tolerancePercent}%`],
    ['Sai chất lượng', `kiểm tra trong ${t.qualityFailure.inspectionWindowHours} giờ`],
    ['Rút khỏi hợp đồng', `nông dân báo ${wd.byFarmer.noticeDays} ngày, phạt ${wd.byFarmer.penaltyPercent}%; doanh nghiệp báo ${wd.byEnterprise.noticeDays} ngày, phạt ${wd.byEnterprise.penaltyPercent}%`],
  ];
};

// Loại khiếu nại → nhóm điều khoản liên quan. `disputeResolution` luôn được thêm vào (bằng chứng cần có).
export const DISPUTE_TYPES = [
  { value: "late_delivery", label: "Giao hàng trễ", groups: ["lateDelivery"] },
  { value: "yield_shortfall", label: "Thiếu sản lượng", groups: ["yieldShortfall"] },
  { value: "quality", label: "Sai chất lượng", groups: ["qualityFailure"] },
  { value: "withdrawal", label: "Đơn phương rút khỏi hợp đồng", groups: ["unilateralWithdrawal"] },
  { value: "other", label: "Vấn đề khác", groups: null },
];

export const disputeTypeLabel = (value) => DISPUTE_TYPES.find((t) => t.value === value)?.label;

/** Danh sách key nhóm cần hiện cho 1 khiếu nại; null = hiện tất cả (khiếu nại cũ chưa có loại, hoặc loại "khác"). */
export const groupsForDispute = (type) => {
  const t = DISPUTE_TYPES.find((x) => x.value === type);
  return t?.groups ? [...t.groups, "forceMajeure", "disputeResolution"].filter((k) => k !== "forceMajeure" || type === "late_delivery" || type === "yield_shortfall") : null;
};
