import crypto from 'crypto';
import { ZodType } from 'zod';
import Contract, { IContract } from '../../models/Contract.model';
import Escrow from '../../models/Escrow.model';
import { AppError } from '../../middlewares/error.middleware';
import { getAiConfig } from '../../config/ai.config';
import { clampLegalTerms, LEGAL_LIMITS } from '../../constants/legalLimits';
import { getDefaultLegalTerms } from '../../constants/defaultLegalTerms';
import { LegalTemplate, LegalTerms, legalTermsSchema } from '../../schemas/legalTerms.schema';
import { createLogger } from '../../utils/logger';
import { getLlmClient } from './llm.factory';
import { LlmError } from './llm.client';
import {
  ReviewOutput, reviewOutputSchema, SuggestInput, SuggestOutput, suggestOutputSchema,
  SummarizeOutput, summarizeOutputSchema,
} from './ai.schemas';
import { buildSuggestUserPrompt, SUGGEST_SYSTEM } from './prompts/suggestTerms.prompt';
import { buildSummarizeUserPrompt, SUMMARIZE_SYSTEM } from './prompts/summarize.prompt';
import { buildReviewUserPrompt, REVIEW_SYSTEM } from './prompts/review.prompt';

const log = createLogger('AI');

export const FALLBACK_MODEL = 'fallback-default';

export interface SuggestionRecord {
  template: LegalTemplate;
  suggestedTerms: LegalTerms;
  model: string;
  createdAt: string;
  /** HMAC do server ký — chứng minh bản đề xuất này thật sự do hệ thống sinh ra cho đúng user. */
  token: string;
}

const RATIONALE_FALLBACK: Record<string, string> = {
  balanced: 'Mức phạt và thời hạn được đặt đối xứng cho hai bên, ở mức phổ biến trong hợp đồng bao tiêu nông sản.',
  farmer_friendly: 'Ân hạn dài hơn, mức phạt nhẹ hơn và thời gian kiểm tra hàng ngắn để bảo vệ nông dân trước rủi ro khách quan.',
  enterprise_friendly: 'Ân hạn ngắn, mức phạt cao hơn và thời gian kiểm tra hàng dài hơn để bảo vệ quyền lợi doanh nghiệp.',
  custom: 'Điều khoản mặc định cân bằng; bạn có thể sửa từng mục theo thỏa thuận của hai bên.',
};

// ---------- helpers ----------

function signingSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new AppError('Máy chủ chưa cấu hình JWT_SECRET', 500);
  return secret;
}

function signSuggestion(userId: string, template: string, terms: unknown, model: string, createdAt: string): string {
  return crypto
    .createHmac('sha256', signingSecret())
    .update(JSON.stringify([userId, template, terms, model, createdAt]))
    .digest('hex');
}

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new LlmError('AI phản hồi quá chậm', 'timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Che chuỗi giống số điện thoại/CCCD/số tài khoản trong văn bản tự do trước khi gửi LLM. */
export function redactFreeText(text?: string): string | undefined {
  if (!text) return undefined;
  return text.replace(/\d[\d .\-]{7,}\d/g, '[đã ẩn]').slice(0, 1000);
}

type LlmTask<T> = { system: string; user: string; schema: ZodType<T>; endpoint: string; userId: string };

async function runLlm<T>({ system, user, schema, endpoint, userId }: LlmTask<T>): Promise<{ data: T; model: string }> {
  const cfg = getAiConfig();
  const client = getLlmClient();
  if (!client) throw new LlmError('Chưa cấu hình LLM', 'unavailable');

  const startedAt = Date.now();
  try {
    const res = await withDeadline(client.generateJson({ system, user, schema }), cfg.timeoutMs);
    log.info('LLM ok', {
      userId, endpoint, model: res.model, latencyMs: Date.now() - startedAt,
      inputTokens: res.inputTokens, outputTokens: res.outputTokens,
    });
    return { data: res.data, model: res.model };
  } catch (err) {
    log.warn('LLM failed', {
      userId, endpoint, model: cfg.model, latencyMs: Date.now() - startedAt,
      kind: err instanceof LlmError ? err.kind : 'unknown',
    });
    throw err;
  }
}

function llmFailureToHttp(err: unknown): AppError {
  if (err instanceof LlmError) {
    if (err.kind === 'unavailable') return new AppError('Tính năng AI chưa được cấu hình trên máy chủ', 503);
    if (err.kind === 'timeout') return new AppError('AI phản hồi quá chậm, vui lòng thử lại', 504);
    if (err.kind === 'invalid_output') return new AppError('AI trả về kết quả không hợp lệ, vui lòng thử lại', 502);
    return new AppError('Không kết nối được dịch vụ AI, vui lòng thử lại sau', 502);
  }
  return err instanceof AppError ? err : new AppError('Lỗi không xác định khi gọi AI', 500);
}

// ---------- service ----------

export class AiService {
  /** Đề xuất điều khoản. Không bao giờ ném lỗi do LLM: lỗi → trả điều khoản mặc định theo template. */
  static async suggestTerms(input: SuggestInput, userId: string) {
    let terms: LegalTerms;
    let rationale: SuggestOutput['rationale'];
    let model: string;
    let source: 'ai' | 'fallback' = 'ai';

    try {
      const { data, model: usedModel } = await runLlm({
        system: SUGGEST_SYSTEM,
        user: buildSuggestUserPrompt(input),
        schema: suggestOutputSchema,
        endpoint: 'suggest-terms',
        userId,
      });
      terms = { ...data.legalTerms, template: input.template };
      rationale = data.rationale;
      model = usedModel;
    } catch {
      source = 'fallback';
      model = FALLBACK_MODEL;
      terms = getDefaultLegalTerms(input.template, input.productName);
      const text = RATIONALE_FALLBACK[input.template];
      rationale = {
        lateDelivery: text, yieldShortfall: text, qualityFailure: text,
        unilateralWithdrawal: text, forceMajeure: text, disputeResolution: text,
      };
    }

    // Guardrail bằng code: luôn chặn mức phạt về trần, kể cả khi LLM "quên".
    const { terms: safeTerms, clamped } = clampLegalTerms(terms);
    const createdAt = new Date().toISOString();
    const suggestion: SuggestionRecord = {
      template: input.template,
      suggestedTerms: safeTerms,
      model,
      createdAt,
      token: signSuggestion(userId, input.template, safeTerms, model, createdAt),
    };

    return {
      legalTerms: safeTerms,
      rationale,
      source,
      clamped,
      warning: source === 'fallback' ? 'AI chưa sẵn sàng nên hệ thống dùng điều khoản mặc định theo mẫu bạn chọn.' : undefined,
      suggestion,
    };
  }

  /**
   * Chuẩn bị legalTerms + aiAssist từ body tạo hợp đồng.
   * - legalTerms: validate zod, từ chối mức phạt vượt trần (không tự ý sửa dữ liệu người dùng).
   * - aiSuggestion: chỉ được tin nếu chữ ký HMAC khớp; nếu không thì bỏ qua (không lưu).
   */
  static prepareContractTerms(
    rawTerms: unknown,
    rawSuggestion: unknown,
    userId: string
  ): { legalTerms?: LegalTerms; aiAssist?: IContract['aiAssist'] } {
    if (rawTerms === undefined || rawTerms === null) return {};

    const parsed = legalTermsSchema.safeParse(rawTerms);
    if (!parsed.success) {
      throw new AppError(`Điều khoản pháp lý không hợp lệ: ${parsed.error.issues[0]?.path.join('.')}`, 400);
    }
    const { clamped } = clampLegalTerms(parsed.data);
    if (clamped.length > 0) {
      throw new AppError(
        `Mức phạt vượt trần ${LEGAL_LIMITS.MAX_PENALTY_PERCENT}%: ${clamped.join(', ')}`,
        400
      );
    }

    const result: { legalTerms?: LegalTerms; aiAssist?: IContract['aiAssist'] } = { legalTerms: parsed.data };

    const s = rawSuggestion as Partial<SuggestionRecord> | undefined;
    if (s && typeof s === 'object' && s.token && s.createdAt && s.model && s.template) {
      const expected = signSuggestion(userId, s.template, s.suggestedTerms, s.model, s.createdAt);
      const given = Buffer.from(String(s.token));
      const want = Buffer.from(expected);
      if (given.length === want.length && crypto.timingSafeEqual(given, want)) {
        result.aiAssist = {
          lastSuggestion: {
            template: s.template,
            suggestedTerms: s.suggestedTerms,
            model: s.model,
            createdAt: new Date(s.createdAt),
            createdBy: userId as never,
          },
        };
      } else {
        log.warn('Chữ ký bản AI đề xuất không khớp, bỏ qua', { userId });
      }
    }
    return result;
  }

  // ----- summarize / review -----

  private static async loadContractForParty(contractId: string, userId: string): Promise<IContract> {
    const contract = await Contract.findById(contractId);
    if (!contract) throw new AppError('Không tìm thấy hợp đồng', 404);
    if (contract.farmerId.toString() !== userId && contract.enterpriseId.toString() !== userId) {
      throw new AppError('Bạn không có quyền truy cập hợp đồng này', 403);
    }
    return contract;
  }

  /** Chỉ lấy field cần cho phân tích; bỏ tên, SĐT, email, địa chỉ chi tiết, số tài khoản, CCCD. */
  private static async toLlmContractData(contract: IContract) {
    const escrow = await Escrow.findOne({ contractId: contract._id }).select('milestones');
    return {
      status: contract.status,
      productName: contract.productName,
      quantity: contract.quantity,
      unit: contract.unit,
      pricePerUnit: contract.pricePerUnit,
      totalValue: contract.totalValue,
      depositPercentage: contract.depositPercentage,
      paymentTerms: contract.paymentTerms,
      deliveryDate: contract.deliveryDate,
      signedByFarmer: contract.signedByFarmer,
      signedByEnterprise: contract.signedByEnterprise,
      province: contract.farmLocation?.province,
      notes: redactFreeText(contract.notes),
      riskSharingTerms: redactFreeText(contract.riskSharingTerms),
      legalTerms: contract.legalTerms ? JSON.parse(JSON.stringify(contract.legalTerms)) : null,
      milestones: escrow?.milestones?.map((m) => ({
        step: m.step, name: m.name, releasePercentage: m.releasePercentage,
      })),
    };
  }

  static async summarize(contractId: string, userId: string): Promise<SummarizeOutput & { model: string }> {
    const contract = await this.loadContractForParty(contractId, userId);
    try {
      const { data, model } = await runLlm({
        system: SUMMARIZE_SYSTEM,
        user: buildSummarizeUserPrompt(await this.toLlmContractData(contract)),
        schema: summarizeOutputSchema,
        endpoint: 'summarize',
        userId,
      });
      return { ...data, model };
    } catch (err) {
      throw llmFailureToHttp(err);
    }
  }

  static async review(contractId: string, userId: string): Promise<ReviewOutput & { model: string }> {
    const contract = await this.loadContractForParty(contractId, userId);
    try {
      const { data, model } = await runLlm({
        system: REVIEW_SYSTEM,
        user: buildReviewUserPrompt(await this.toLlmContractData(contract)),
        schema: reviewOutputSchema,
        endpoint: 'review',
        userId,
      });
      return { ...data, model };
    } catch (err) {
      throw llmFailureToHttp(err);
    }
  }
}
