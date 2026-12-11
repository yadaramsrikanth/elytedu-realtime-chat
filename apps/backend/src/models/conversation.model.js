const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
      ],
      required: [true, 'Conversation participants are required.'],
      validate: [
        {
          validator: (value) => Array.isArray(value) && value.length === 2,
          message: 'A conversation must have exactly two participants.',
        },
        {
          validator: (value) => {
            if (!Array.isArray(value) || value.length !== 2) {
              return true;
            }
            return value[0].toString() !== value[1].toString();
          },
          message: 'Conversation participants must be two distinct users.',
        },
      ],
    },
    participantKey: {
      type: String,
      required: [true, 'Participant key is required.'],
      unique: true,
      trim: true,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

// Generate a deterministic key regardless of participant array order.
conversationSchema.pre('validate', function () {
  if (Array.isArray(this.participants) && this.participants.length === 2) {
    const sortedIds = this.participants.map((id) => id.toString()).sort();
    this.participantKey = sortedIds.join('_');
  }
});

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
