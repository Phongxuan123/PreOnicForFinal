import mongoose, { Document, Schema } from 'mongoose';

export interface ICampaign extends Document {
  farmerId: mongoose.Types.ObjectId;

  farmName: string;

  title: string;

  description: string;

  banner: string;

  harvestMonth: number;

  harvestYear: number;

  province: string;

  status: 'draft' | 'active' | 'completed';

  isActive: boolean;

  createdAt: Date;

  updatedAt: Date;
}

const CampaignSchema = new Schema<ICampaign>(
  {
    farmerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    farmName: {
      type: String,
      required: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: '',
    },

    banner: {
      type: String,
      default:
        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200',
    },

    harvestMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },

    harvestYear: {
      type: Number,
      required: true,
    },

    province: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ['draft', 'active', 'completed'],
      default: 'draft',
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

CampaignSchema.index({
  farmerId: 1,
});

CampaignSchema.index({
  status: 1,
});

CampaignSchema.index({
  harvestMonth: 1,
  harvestYear: 1,
});

CampaignSchema.index({
  province: 1,
});

export default mongoose.model<ICampaign>(
  'Campaign',
  CampaignSchema
);