import { Router } from 'express';
import {
  protect,
  restrictTo,
  requireCompleteProfile,
} from '../middlewares/auth.middleware';
import {
  getCampaigns,
  getMyCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  addCampaignProduct,
  updateCampaignProduct,
  deleteCampaignProduct,
} from '../controllers/campaign.controller';

const router = Router();

/**
 * @route   GET /api/v1/campaigns
 * @desc    Lấy tất cả chiến dịch của các nông trại
 * @access  Public
 */
router.get('/', getCampaigns);

/**
 * @route   GET /api/v1/campaigns/my
 * @desc    Lấy chiến dịch của nông dân đang đăng nhập
 * @access  Private (Farmer)
 */
router.get('/my', protect, restrictTo('farmer'), getMyCampaigns);

/**
 * @route   GET /api/v1/campaigns/:id
 * @desc    Chi tiết chiến dịch + danh sách sản phẩm cần bao tiêu
 * @access  Public
 */
router.get('/:id', getCampaign);

/**
 * @route   POST /api/v1/campaigns
 * @desc    Tạo chiến dịch mới cho nông trại
 * @access  Private (Farmer)
 */
router.post('/', protect, restrictTo('farmer'), requireCompleteProfile, createCampaign);

/**
 * @route   PUT /api/v1/campaigns/:id
 * @desc    Cập nhật chiến dịch
 * @access  Private (Owner)
 */
router.put('/:id', protect, restrictTo('farmer'), updateCampaign);

/**
 * @route   DELETE /api/v1/campaigns/:id
 * @desc    Xóa chiến dịch (soft delete)
 * @access  Private (Owner)
 */
router.delete('/:id', protect, restrictTo('farmer'), deleteCampaign);

/**
 * @route   POST /api/v1/campaigns/:id/products
 * @desc    Thêm sản phẩm cần bao tiêu vào chiến dịch
 * @access  Private (Owner)
 */
router.post('/:id/products', protect, restrictTo('farmer'), requireCompleteProfile, addCampaignProduct);

/**
 * @route   PUT /api/v1/campaigns/products/:productId
 * @desc    Cập nhật sản phẩm chiến dịch
 * @access  Private (Owner)
 */
router.put('/products/:productId', protect, restrictTo('farmer'), updateCampaignProduct);

/**
 * @route   DELETE /api/v1/campaigns/products/:productId
 * @desc    Xóa sản phẩm chiến dịch
 * @access  Private (Owner)
 */
router.delete('/products/:productId', protect, restrictTo('farmer'), deleteCampaignProduct);

export default router;
