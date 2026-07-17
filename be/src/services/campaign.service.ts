import Campaign, { ICampaign } from '../models/Campaign.model';
import CampaignProduct from '../models/CampaignProduct.model';
import User from '../models/User.model';
import { AppError } from '../middlewares/error.middleware';

export interface CreateCampaignBody {
  description?: string;
  banner?: string;
  harvestMonth: number;
  harvestYear: number;
}

export interface UpdateCampaignBody {
  description?: string;
  banner?: string;
  status?: 'draft' | 'active' | 'completed';
}
export class CampaignService {
    static async create(
    body: CreateCampaignBody,
    userId: string
): Promise<ICampaign>{

    const farmer=await User.findById(userId);

    if(!farmer){

        throw new AppError(
            "Không tìm thấy người dùng",
            404
        );

    }

    if(farmer.role!=="farmer"){

        throw new AppError(
            "Chỉ nông dân mới được tạo chiến dịch",
            403
        );

    }

    if(!farmer.farmName){

        throw new AppError(
            "Bạn chưa cập nhật tên nông trại",
            400
        );

    }

    if(!farmer.province){

        throw new AppError(
            "Bạn chưa cập nhật tỉnh/thành phố",
            400
        );

    }

    const existed=await Campaign.findOne({

        farmerId:userId,

        harvestMonth:body.harvestMonth,

        harvestYear:body.harvestYear,

        isActive:true

    });

    if(existed){

        throw new AppError(
            "Bạn đã tạo chiến dịch cho tháng này",
            400
        );

    }

    const title=
`${farmer.farmName} - Chiến dịch thu hoạch tháng ${body.harvestMonth}/${body.harvestYear}`;

    const campaign=await Campaign.create({

        farmerId:userId,

        farmName:farmer.farmName,

        province:farmer.province,

        title,

        description:body.description,

        banner:body.banner,

        harvestMonth:body.harvestMonth,

        harvestYear:body.harvestYear

    });

    return campaign;

}
static async getById(
id:string
):Promise<ICampaign>{

const campaign=await Campaign.findById(id);

if(!campaign||!campaign.isActive){

throw new AppError(

"Chiến dịch không tồn tại",

404

);

}

return campaign;

}
static async delete(
campaignId:string,
userId:string
){

const campaign=await Campaign.findById(campaignId);

if(!campaign){

throw new AppError(
"Không tìm thấy chiến dịch",
404
);

}

if(campaign.farmerId.toString()!=userId){

throw new AppError(

"Bạn không có quyền",

403

);


}

campaign.isActive=false;

await campaign.save();

}
static async update(

campaignId:string,

userId:string,

body:UpdateCampaignBody

){

const campaign=await Campaign.findById(campaignId);

if(!campaign){

throw new AppError(
"Không tìm thấy chiến dịch",
404
);

}

if(campaign.farmerId.toString()!=userId){

throw new AppError(
"Bạn không có quyền",
403
);

}

if(body.description!==undefined){

campaign.description=body.description;

}

if(body.banner!==undefined){

campaign.banner=body.banner;

}

if(body.status!==undefined){

campaign.status=body.status;

}

await campaign.save();

return campaign;

}
static async getMyCampaigns(

userId:string

){

return Campaign.find({

farmerId:userId,

isActive:true

}).sort({

createdAt:-1

});

}
static async getAll(){

const campaigns=await Campaign.aggregate([

{

$match:{

isActive:true

}

},

{

$lookup:{

from:"campaignproducts",

localField:"_id",

foreignField:"campaignId",

as:"products"

}

},

{

$addFields:{

totalProducts:{

$size:"$products"

},

totalQuantity:{

$sum:"$products.expectedQuantity"

}

}

},

{

$project:{

products:0

}

},

{

$sort:{

createdAt:-1

}

}

]);

return campaigns;

}

}
export default CampaignService;