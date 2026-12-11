const mongoose = require('mongoose');

const MAX_MEDIA_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

const EXPECTED_RESOURCE_TYPE = {
  image: 'image',
  video: 'video',
  voice: 'video',
};

const mediaSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: [true, 'Media publicId is required.'],
      trim: true,
    },
    resourceType: {
      type: String,
      enum: ['image', 'video'],
      required: [true, 'Media resourceType is required.'],
    },
    deliveryType: {
      type: String,
      enum: ['upload', 'authenticated'],
      default: 'upload',
    },
    format: {
      type: String,
      trim: true,
    },
    mimeType: {
      type: String,
      trim: true,
    },
    size: {
      type: Number,
      required: [true, 'Media size is required.'],
      validate: {
        validator: (value) => typeof value === 'number' && value > 0,
        message: 'Media size must be greater than 0 bytes.',
      },
      max: [MAX_MEDIA_SIZE_BYTES, 'Media size cannot exceed 50 MB.'],
    },
    duration: {
      type: Number,
      min: [0, 'Media duration cannot be negative.'],
    },
    width: {
      type: Number,
      min: [0, 'Media width cannot be negative.'],
    },
    height: {
      type: Number,
      min: [0, 'Media height cannot be negative.'],
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'Conversation reference is required.'],
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender reference is required.'],
    },
    type: {
      type: String,
      enum: ['text', 'image', 'video', 'voice'],
      required: [true, 'Message type is required.'],
    },
    text: {
      type: String,
      trim: true,
      maxlength: [5000, 'Message text cannot exceed 5000 characters.'],
      required: [
        function () {
          return this.type === 'text' && !this.isDeleted;
        },
        'Message text is required for text messages.',
      ],
    },
    media: {
      type: mediaSchema,
      default: undefined,
    },
    clientMessageId: {
      type: String,
      required: [true, 'clientMessageId is required.'],
      trim: true,
    },
    editedAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Derive delivery/read status from timestamps rather than storing redundant state.
messageSchema.virtual('status').get(function () {
  if (this.readAt) {
    return 'read';
  }
  if (this.deliveredAt) {
    return 'delivered';
  }
  return 'sent';
});

messageSchema.pre('validate', function () {
  if (this.editedAt != null && this.type !== 'text') {
    this.invalidate('editedAt', 'Only text messages can be edited.');
  }

  if (this.readAt != null && this.deliveredAt == null) {
    this.invalidate('deliveredAt', 'deliveredAt is required when readAt is set.');
  }

  if (this.isDeleted) {
    if (!this.deletedAt) {
      this.invalidate('deletedAt', 'deletedAt is required when isDeleted is true.');
    }
    return;
  }

  if (this.type === 'text') {
    if (this.media != null) {
      this.invalidate('media', 'Text messages cannot include media.');
    }
    return;
  }

  if (['image', 'video', 'voice'].includes(this.type)) {
    if (this.text && this.text.length > 0) {
      this.invalidate('text', 'Media messages cannot include text.');
    }

    if (!this.media) {
      this.invalidate('media', 'Media metadata is required for media messages.');
      return;
    }

    const expectedType = EXPECTED_RESOURCE_TYPE[this.type];
    if (this.media.resourceType && this.media.resourceType !== expectedType) {
      this.invalidate(
        'media.resourceType',
        `${this.type} messages require resourceType "${expectedType}".`
      );
    }
  }
});

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index(
  { conversation: 1, sender: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } },
  }
);

const Message = mongoose.model('Message', messageSchema);

module.exports = Message;
