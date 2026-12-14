import api from './api';

// LLM có thể mất tới ~30s nên nới timeout so với mặc định 15s của axios instance.
const AI_TIMEOUT_MS = 45000;

const unwrap = (error, fallback) => {
  throw error.response?.data || { success: false, message: fallback };
};

const aiService = {
  /** Đề xuất điều khoản pháp lý. Server tự fallback sang điều khoản mặc định nếu AI lỗi. */
  suggestTerms: async (payload) => {
    try {
      const res = await api.post('/ai/contracts/suggest-terms', payload, { timeout: AI_TIMEOUT_MS });
      return res.data;
    } catch (error) {
      return unwrap(error, 'Không lấy được đề xuất điều khoản');
    }
  },

  summarize: async (contractId) => {
    try {
      const res = await api.post(`/ai/contracts/${contractId}/summarize`, {}, { timeout: AI_TIMEOUT_MS });
      return res.data;
    } catch (error) {
      return unwrap(error, 'Không giải thích được hợp đồng');
    }
  },

  review: async (contractId) => {
    try {
      const res = await api.post(`/ai/contracts/${contractId}/review`, {}, { timeout: AI_TIMEOUT_MS });
      return res.data;
    } catch (error) {
      return unwrap(error, 'Không rà soát được hợp đồng');
    }
  },
};

export default aiService;
