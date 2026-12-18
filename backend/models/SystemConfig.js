import mongoose from 'mongoose';

const systemConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      default: 'We are currently performing scheduled maintenance. Please check back shortly.',
    },
    announcementEnabled: {
      type: Boolean,
      default: false,
    },
    announcementText: {
      type: String,
      default: '',
    },
    featureFlags: {
      chatEnabled: { type: Boolean, default: true },
      fineEnabled: { type: Boolean, default: true },
      costRequestEnabled: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.model('SystemConfig', systemConfigSchema);
