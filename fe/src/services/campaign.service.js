/**
 * Campaign Service — FE API calls cho tính năng chiến dịch bao tiêu
 * Kết nối tới BE /api/v1/campaigns/*
 */
import api from './api';

const campaignService = {
  /**
   * Lấy tất cả chiến dịch của các nông trại (public)
   */
  getAll: async () => {
    const response = await api.get('/campaigns');
    return response.data;
  },

  /**
   * Lấy chiến dịch của nông dân đang đăng nhập
   */
  getMyCampaigns: async () => {
    const response = await api.get('/campaigns/my');
    return response.data;
  },

  /**
   * Chi tiết một chiến dịch + danh sách sản phẩm cần bao tiêu
   * @param {string} id
   */
  getById: async (id) => {
    const response = await api.get(`/campaigns/${id}`);
    return response.data;
  },

  /**
   * Tạo chiến dịch mới (nông dân)
   * @param {{ harvestMonth: number, harvestYear: number, description?: string, banner?: string }} data
   */
  create: async (data) => {
    const response = await api.post('/campaigns', data);
    return response.data;
  },

  /**
   * Cập nhật chiến dịch (chủ sở hữu)
   */
  update: async (id, data) => {
    const response = await api.put(`/campaigns/${id}`, data);
    return response.data;
  },

  /**
   * Xóa chiến dịch (chủ sở hữu)
   */
  delete: async (id) => {
    const response = await api.delete(`/campaigns/${id}`);
    return response.data;
  },

  /**
   * Thêm sản phẩm cần bao tiêu vào chiến dịch
   * @param {string} campaignId
   * @param {Object} data
   */
  addProduct: async (campaignId, data) => {
    const response = await api.post(`/campaigns/${campaignId}/products`, data);
    return response.data;
  },

  /**
   * Cập nhật sản phẩm chiến dịch
   */
  updateProduct: async (productId, data) => {
    const response = await api.put(`/campaigns/products/${productId}`, data);
    return response.data;
  },

  /**
   * Xóa sản phẩm chiến dịch
   */
  deleteProduct: async (productId) => {
    const response = await api.delete(`/campaigns/products/${productId}`);
    return response.data;
  },
};

export default campaignService;
