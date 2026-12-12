import mongoose from 'mongoose';
import Contract from '../models/Contract.model';
import User from '../models/User.model';
import { AiService, FALLBACK_MODEL, redactFreeText } from '../services/ai/ai.service';
import { getLlmClient } from '../services/ai/llm.factory';
import { LlmError } from '../services/ai/llm.client';
import { clampLegalTerms, LEGAL_LIMITS } from '../constants/legalLimits';
import { getDefaultLegalTerms } from '../constants/defaultLegalTerms';
import { LEGAL_TEMPLATES, legalTermsSchema } from '../schemas/legalTerms.schema';
import { connectTestDb, disconnectTestDb, clearTestDb } from './helpers/db';

jest.mock('../services/ai/llm.factory');
const mockedGetClient = getLlmClient as jest.MockedFunction<typeof getLlmClient>;

const baseInput = {
  productName: 'Thanh long ruột đỏ',
  quantity: 5,
  unit: 'tan' as const,
  pricePerUnit: 25000,
  template: 'balanced' as const,
};

const fakeClient = (data: unknown) =>
  ({ generateJson: jest.fn().mockResolvedValue({ data, model: 'fake-model' }) });

describe('legalLimits / defaultLegalTerms', () => {
  it('clamps penalties above the 8% ceiling', () => {
    const terms = getDefaultLegalTerms('balanced');
    terms.lateDelivery.maxPenaltyPercent = 30;
    terms.lateDelivery.penaltyPercentPerDay = 20;
    terms.yieldShortfall.penaltyPercent = 15;
    terms.unilateralWithdrawal.byFarmer.penaltyPercent = 50;
    const { terms: safe, clamped } = clampLegalTerms(terms);
    expect(safe.lateDelivery.maxPenaltyPercent).toBe(LEGAL_LIMITS.MAX_PENALTY_PERCENT);
    expect(safe.lateDelivery.penaltyPercentPerDay).toBe(LEGAL_LIMITS.MAX_PENALTY_PERCENT);
    expect(safe.yieldShortfall.penaltyPercent).toBe(8);
    expect(safe.unilateralWithdrawal.byFarmer.penaltyPercent).toBe(8);
    expect(clamped.length).toBe(4);
  });

  it('every default template is schema-valid and within limits', () => {
    for (const template of LEGAL_TEMPLATES) {
      const terms = getDefaultLegalTerms(template, 'cà phê');
      expect(legalTermsSchema.safeParse(terms).success).toBe(true);
      expect(clampLegalTerms(terms).clamped).toEqual([]);
    }
  });

  it('gives different quality standards for dragon fruit, coffee and rice', () => {
    const dragon = getDefaultLegalTerms('balanced', 'Thanh long');
    const coffee = getDefaultLegalTerms('balanced', 'Cà phê Robusta');
    const rice = getDefaultLegalTerms('balanced', 'Gạo ST25');
    expect(new Set([dragon, coffee, rice].map((t) => t.qualityFailure.standards.join('|'))).size).toBe(3);
    // Hàng tươi: kiểm tra nhanh hơn và ân hạn ngắn hơn.
    expect(dragon.qualityFailure.inspectionWindowHours).toBeLessThanOrEqual(24);
    expect(dragon.lateDelivery.graceDays).toBeLessThan(coffee.lateDelivery.graceDays);
  });

  it('farmer_friendly protects the farmer more than enterprise_friendly', () => {
    const f = getDefaultLegalTerms('farmer_friendly');
    const e = getDefaultLegalTerms('enterprise_friendly');
    expect(f.unilateralWithdrawal.byFarmer.penaltyPercent).toBeLessThan(e.unilateralWithdrawal.byFarmer.penaltyPercent);
    expect(f.qualityFailure.inspectionWindowHours).toBeLessThan(e.qualityFailure.inspectionWindowHours);
  });
});

describe('AiService.suggestTerms', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret';
  });

  it('falls back to template defaults when no LLM is configured', async () => {
    mockedGetClient.mockReturnValue(null);
    const res = await AiService.suggestTerms(baseInput, 'user1');
    expect(res.source).toBe('fallback');
    expect(res.suggestion.model).toBe(FALLBACK_MODEL);
    expect(legalTermsSchema.safeParse(res.legalTerms).success).toBe(true);
    expect(res.warning).toBeTruthy();
  });

  it('falls back when the LLM throws', async () => {
    mockedGetClient.mockReturnValue({ generateJson: jest.fn().mockRejectedValue(new LlmError('boom', 'provider')) });
    const res = await AiService.suggestTerms(baseInput, 'user1');
    expect(res.source).toBe('fallback');
  });

  it('clamps over-limit penalties returned by the LLM', async () => {
    const greedy = getDefaultLegalTerms('balanced');
    greedy.lateDelivery.maxPenaltyPercent = 40;
    greedy.yieldShortfall.penaltyPercent = 25;
    const rationale = Object.fromEntries(
      ['lateDelivery', 'yieldShortfall', 'qualityFailure', 'unilateralWithdrawal', 'forceMajeure', 'disputeResolution'].map((k) => [k, 'ok'])
    );
    mockedGetClient.mockReturnValue(fakeClient({ legalTerms: greedy, rationale }));
    const res = await AiService.suggestTerms(baseInput, 'user1');
    expect(res.source).toBe('ai');
    expect(res.legalTerms.lateDelivery.maxPenaltyPercent).toBe(8);
    expect(res.legalTerms.yieldShortfall.penaltyPercent).toBe(8);
    expect(res.clamped).toEqual(expect.arrayContaining(['lateDelivery.maxPenaltyPercent', 'yieldShortfall.penaltyPercent']));
  });
});

describe('AiService.prepareContractTerms', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret';
    mockedGetClient.mockReturnValue(null);
  });

  it('returns nothing for legacy contracts without legalTerms', () => {
    expect(AiService.prepareContractTerms(undefined, undefined, 'u1')).toEqual({});
  });

  it('keeps a genuine AI suggestion and rejects a forged one', async () => {
    const res = await AiService.suggestTerms(baseInput, 'u1');
    const ok = AiService.prepareContractTerms(res.legalTerms, res.suggestion, 'u1');
    expect(ok.aiAssist?.lastSuggestion?.model).toBe(FALLBACK_MODEL);

    // Sai user → chữ ký không khớp
    expect(AiService.prepareContractTerms(res.legalTerms, res.suggestion, 'u2').aiAssist).toBeUndefined();
    // Sửa nội dung bản đề xuất → không khớp
    const forged = { ...res.suggestion, model: 'claude-fake' };
    expect(AiService.prepareContractTerms(res.legalTerms, forged, 'u1').aiAssist).toBeUndefined();
  });

  it('rejects user-edited terms that exceed the penalty ceiling', () => {
    const terms = getDefaultLegalTerms('balanced');
    terms.unilateralWithdrawal.byEnterprise.penaltyPercent = 20;
    expect(() => AiService.prepareContractTerms(terms, undefined, 'u1')).toThrow(/trần/);
  });

  it('rejects malformed terms', () => {
    expect(() => AiService.prepareContractTerms({ template: 'balanced' }, undefined, 'u1')).toThrow();
  });
});

describe('AiService.summarize / review', () => {
  let farmerId: string;
  let enterpriseId: string;
  let outsiderId: string;
  let contractId: string;

  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    const mk = (role: string, name: string) =>
      User.create({ email: `${name}@test.local`, password: 'password123', role, firstName: name, lastName: 'T', fullName: `${name} T` });
    const [farmer, enterprise, outsider] = await Promise.all([mk('farmer', 'Nguyen'), mk('enterprise', 'Tran'), mk('farmer', 'Other')]);
    farmerId = String(farmer._id);
    enterpriseId = String(enterprise._id);
    outsiderId = String(outsider._id);

    // Hợp đồng cũ: không có legalTerms
    const contract = await Contract.create({
      contractCode: 'PRE-TEST-AI-1',
      farmerId: farmer._id,
      enterpriseId: enterprise._id,
      farmerName: 'Nguyen Van A',
      enterpriseName: 'Cong ty Tran',
      productName: 'Gạo ST25',
      quantity: 2,
      unit: 'tan',
      pricePerUnit: 1000,
      totalValue: 0,
      commission: 0,
      depositAmount: 0,
      depositPercentage: 50,
      paymentTerms: '50_50',
      deliveryDate: new Date(),
      status: 'pending',
      notes: 'Liên hệ 0912345678 để giao hàng',
    });
    contractId = String(contract._id);
    process.env.JWT_SECRET = 'test-secret';
  });

  it('returns 403 for a user who is not a party', async () => {
    mockedGetClient.mockReturnValue(null);
    await expect(AiService.summarize(contractId, outsiderId)).rejects.toMatchObject({ statusCode: 403 });
    await expect(AiService.review(contractId, outsiderId)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('returns 404 for an unknown contract', async () => {
    await expect(AiService.summarize(String(new mongoose.Types.ObjectId()), farmerId)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('returns 503 (not a crash) when AI is not configured', async () => {
    mockedGetClient.mockReturnValue(null);
    await expect(AiService.summarize(contractId, farmerId)).rejects.toMatchObject({ statusCode: 503 });
  });

  it('works on legacy contracts and never sends names or phone numbers to the LLM', async () => {
    const out = {
      overview: 'Tóm tắt',
      sections: [{ key: 'payment', title: 'Thanh toán', points: [{ text: 'Trả 50/50', sources: ['paymentTerms'] }] }],
    };
    const client = fakeClient(out);
    mockedGetClient.mockReturnValue(client);

    const res = await AiService.summarize(contractId, enterpriseId);
    expect(res.overview).toBe('Tóm tắt');

    const sentPrompt = JSON.stringify(client.generateJson.mock.calls[0][0]);
    expect(sentPrompt).toContain('Gạo ST25');
    expect(sentPrompt).not.toContain('Nguyen Van A');
    expect(sentPrompt).not.toContain('Cong ty Tran');
    expect(sentPrompt).not.toContain('0912345678');
  });

  it('redactFreeText masks long digit sequences', () => {
    expect(redactFreeText('SĐT 0912 345 678, STK 1234567890')).not.toMatch(/\d{7}/);
  });
});
