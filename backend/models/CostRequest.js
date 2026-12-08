import mongoose from 'mongoose';

const costRequestSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    month: {
      type: String,
      required: true,
    },
    userId: {
      type: String,
      required: true,
    },
    userName: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: ['deposit', 'bazar'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    description: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: {
      type: String,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

costRequestSchema.index({ groupId: 1, month: 1, status: 1 });
costRequestSchema.index({ groupId: 1, userId: 1, month: 1 });

export default mongoose.model('CostRequest', costRequestSchema);
