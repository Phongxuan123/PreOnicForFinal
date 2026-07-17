import CampaignProduct, {
  ICampaignProduct,
} from '../models/CampaignProduct.model';

import Campaign from '../models/Campaign.model';
import Product from '../models/Product.model';

import { AppError } from '../middlewares/error.middleware';

export interface CreateCampaignProductBody {
  // Cho phép tạo sản phẩm chiến dịch từ một sản phẩm đã đăng bán (kế thừa thông tin),
  // hoặc nhập tay toàn bộ thông tin.
  sourceProductId?: string;

  productName?: string;

  category?: string;

  image?: string;

  description?: string;

  expectedQuantity: number;

  expectedPrice: number;

  unit?: string;
}

export interface UpdateCampaignProductBody {
  productName?: string;
  category?: string;
  image?: string;
  description?: string;
  expectedQuantity?: number;
  expectedPrice?: number;
  unit?: string;
  status?: 'open' | 'fully_contracted' | 'closed';
}

export class CampaignProductService {
  // Xác thực chiến dịch tồn tại và người dùng là chủ sở hữu.
  private static async assertOwnedCampaign(
    campaignId: string,
    userId: string
  ) {
    const campaign = await Campaign.findById(campaignId);

    if (!campaign || !campaign.isActive) {
      throw new AppError('Không tìm thấy chiến dịch', 404);
    }

    if (campaign.farmerId.toString() !== userId) {
      throw new AppError('Bạn không có quyền thao tác trên chiến dịch này', 403);
    }

    return campaign;
  }

  static async create(
    campaignId: string,
    userId: string,
    body: CreateCampaignProductBody
  ): Promise<ICampaignProduct> {
    const campaign = await this.assertOwnedCampaign(campaignId, userId);

    if (campaign.status === 'completed') {
      throw new AppError('Chiến dịch đã kết thúc', 400);
    }

    if (!body.expectedQuantity || body.expectedQuantity < 1) {
      throw new AppError('Sản lượng dự kiến phải lớn hơn 0', 400);
    }

    if (body.expectedPrice === undefined || body.expectedPrice < 0) {
      throw new AppError('Giá dự kiến không hợp lệ', 400);
    }

    let productName = '';
    let image = '';
    let category = '';
    let description = '';
    let unit = '';
    let sourceProductId;

    if (body.sourceProductId) {
      const product = await Product.findById(body.sourceProductId);

      if (!product) {
        throw new AppError('Không tìm thấy sản phẩm nguồn', 404);
      }

      sourceProductId = product._id;
      productName = product.name;
      image = product.image;
      category = product.category;
      description = product.description;
      unit = product.unit;
    } else {
      if (!body.productName || !body.productName.trim()) {
        throw new AppError('Tên sản phẩm là bắt buộc', 400);
      }

      productName = body.productName.trim();
      image = body.image || undefined!;
      category = body.category || 'other';
      description = body.description || '';
      unit = body.unit || 'kg';
    }

    const campaignProduct = await CampaignProduct.create({
      campaignId,
      sourceProductId,
      productName,
      image,
      category,
      description,
      unit,
      expectedQuantity: body.expectedQuantity,
      remainingQuantity: body.expectedQuantity,
      expectedPrice: body.expectedPrice,
    });

    return campaignProduct;
  }

  static async getByCampaign(campaignId: string) {
    return CampaignProduct.find({
      campaignId,
      isActive: true,
    }).sort({ createdAt: -1 });
  }

  static async getById(id: string) {
    const product = await CampaignProduct.findById(id);

    if (!product || !product.isActive) {
      throw new AppError('Không tìm thấy sản phẩm', 404);
    }

    return product;
  }

  static async update(
    id: string,
    userId: string,
    body: UpdateCampaignProductBody
  ) {
    const product = await CampaignProduct.findById(id);

    if (!product || !product.isActive) {
      throw new AppError('Không tìm thấy sản phẩm', 404);
    }

    await this.assertOwnedCampaign(product.campaignId.toString(), userId);

    if (body.productName !== undefined) product.productName = body.productName;
    if (body.category !== undefined) product.category = body.category as ICampaignProduct['category'];
    if (body.image !== undefined) product.image = body.image;
    if (body.description !== undefined) product.description = body.description;
    if (body.unit !== undefined) product.unit = body.unit;
    if (body.expectedPrice !== undefined) product.expectedPrice = body.expectedPrice;

    // Khi đổi sản lượng dự kiến, đồng bộ lại phần còn lại theo tỉ lệ đã bao tiêu.
    if (body.expectedQuantity !== undefined) {
      const contracted = product.expectedQuantity - product.remainingQuantity;
      product.expectedQuantity = body.expectedQuantity;
      product.remainingQuantity = Math.max(0, body.expectedQuantity - contracted);
    }

    if (body.status !== undefined) product.status = body.status;

    await product.save();

    return product;
  }

  static async delete(id: string, userId: string) {
    const product = await CampaignProduct.findById(id);

    if (!product) {
      throw new AppError('Không tìm thấy sản phẩm', 404);
    }

    await this.assertOwnedCampaign(product.campaignId.toString(), userId);

    product.isActive = false;
    await product.save();
  }
}

export default CampaignProductService;
