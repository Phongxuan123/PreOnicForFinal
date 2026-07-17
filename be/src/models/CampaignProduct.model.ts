import mongoose, { Document, Schema } from 'mongoose';

export interface ICampaignProduct extends Document {
  campaignId: mongoose.Types.ObjectId;

  productName: string;

  category:
    | 'fruit'
    | 'vegetable'
    | 'rice'
    | 'coffee'
    | 'tea'
    | 'spice'
    | 'grain'
    | 'other';

  image: string;

  expectedQuantity: number;

  remainingQuantity: number;

  expectedPrice: number;

  unit: string;


  description: string;
  
  sourceProductId?: mongoose.Types.ObjectId;
  status:
    | 'open'
    | 'fully_contracted'
    | 'closed';

  isActive: boolean;

  createdAt: Date;

  updatedAt: Date;
}

const CampaignProductSchema = new Schema<ICampaignProduct>(
  {
    campaignId: {
      type: Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
    },

    productName: {
      type: String,
      required: true,
      trim: true,
    },

    sourceProductId:{
    type:Schema.Types.ObjectId,
    ref:"Product"
    },
    category: {
      type: String,
      enum: [
        'fruit',
        'vegetable',
        'rice',
        'coffee',
        'tea',
        'spice',
        'grain',
        'other',
      ],
      required: true,
    },

    image: {
      type: String,
      default:
        'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=600',
    },

    expectedQuantity: {
      type: Number,
      required: true,
      min: 1,
    },

    remainingQuantity: {
      type: Number,
      required: true,
      min: 0,
    },

    expectedPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    unit: {
      type: String,
      default: 'kg',
    },

    description: {
      type: String,
      default: '',
    },

status: {
  type: String,
  enum: ['open', 'fully_contracted', 'closed'],
  default: 'open',
},

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (_doc: any, ret: any) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

CampaignProductSchema.index({
  campaignId: 1,
});

CampaignProductSchema.index({
  category: 1,
});

CampaignProductSchema.index({
  status: 1,
});

export default mongoose.model<ICampaignProduct>(
  'CampaignProduct',
  CampaignProductSchema
);
