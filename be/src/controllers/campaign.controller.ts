import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { asyncHandler } from '../middlewares/error.middleware';
import CampaignService from '../services/campaign.service';
import CampaignProductService from '../services/campaignProduct.service';

/**
 * Lấy tất cả chiến dịch (public) — kèm tổng số sản phẩm & tổng sản lượng.
 * GET /api/v1/campaigns
 */
export const getCampaigns = asyncHandler(
  async (_req: AuthRequest, res: Response, _next: NextFunction) => {
    const campaigns = await CampaignService.getAll();

    res.status(200).json({
      success: true,
      status: 'success',
      data: { campaigns },
    });
  }
);

/**
 * Lấy chiến dịch của tôi (nông dân)
 * GET /api/v1/campaigns/my
 */
export const getMyCampaigns = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const campaigns = await CampaignService.getMyCampaigns(req.user!.id);

    res.status(200).json({
      success: true,
      status: 'success',
      data: { campaigns, total: campaigns.length },
    });
  }
);

/**
 * Lấy chi tiết một chiến dịch kèm danh sách sản phẩm cần bao tiêu (public)
 * GET /api/v1/campaigns/:id
 */
export const getCampaign = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const campaign = await CampaignService.getById(req.params.id);
    const products = await CampaignProductService.getByCampaign(req.params.id);

    res.status(200).json({
      success: true,
      status: 'success',
      data: { campaign, products },
    });
  }
);

/**
 * Tạo chiến dịch (nông dân)
 * POST /api/v1/campaigns
 */
export const createCampaign = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const campaign = await CampaignService.create(req.body, req.user!.id);

    res.status(201).json({
      success: true,
      status: 'success',
      message: 'Tạo chiến dịch thành công!',
      data: { campaign },
    });
  }
);

/**
 * Cập nhật chiến dịch (chủ sở hữu)
 * PUT /api/v1/campaigns/:id
 */
export const updateCampaign = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const campaign = await CampaignService.update(
      req.params.id,
      req.user!.id,
      req.body
    );

    res.status(200).json({
      success: true,
      status: 'success',
      message: 'Cập nhật chiến dịch thành công!',
      data: { campaign },
    });
  }
);

/**
 * Xóa chiến dịch (soft delete, chủ sở hữu)
 * DELETE /api/v1/campaigns/:id
 */
export const deleteCampaign = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    await CampaignService.delete(req.params.id, req.user!.id);

    res.status(200).json({
      success: true,
      status: 'success',
      message: 'Xóa chiến dịch thành công!',
    });
  }
);

/**
 * Thêm sản phẩm vào chiến dịch (chủ sở hữu)
 * POST /api/v1/campaigns/:id/products
 */
export const addCampaignProduct = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const product = await CampaignProductService.create(
      req.params.id,
      req.user!.id,
      req.body
    );

    res.status(201).json({
      success: true,
      status: 'success',
      message: 'Thêm sản phẩm vào chiến dịch thành công!',
      data: { product },
    });
  }
);

/**
 * Cập nhật sản phẩm chiến dịch (chủ sở hữu)
 * PUT /api/v1/campaigns/products/:productId
 */
export const updateCampaignProduct = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    const product = await CampaignProductService.update(
      req.params.productId,
      req.user!.id,
      req.body
    );

    res.status(200).json({
      success: true,
      status: 'success',
      message: 'Cập nhật sản phẩm thành công!',
      data: { product },
    });
  }
);

/**
 * Xóa sản phẩm chiến dịch (soft delete, chủ sở hữu)
 * DELETE /api/v1/campaigns/products/:productId
 */
export const deleteCampaignProduct = asyncHandler(
  async (req: AuthRequest, res: Response, _next: NextFunction) => {
    await CampaignProductService.delete(req.params.productId, req.user!.id);

    res.status(200).json({
      success: true,
      status: 'success',
      message: 'Xóa sản phẩm thành công!',
    });
  }
);
