const crypto = require('crypto');
const mongoose = require('mongoose');
const cloudinary = require('../../config/cloudinary');
const Conversation = require('../../models/conversation.model');
const Message = require('../../models/message.model');
const User = require('../../models/user.model');
const { AppError } = require('../../utils/apiResponse');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_MEDIA_SIZE_BYTES = 50 * 1024 * 1024;
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

const VOICE_MIME_TYPES = {
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  wav: 'audio/wav',
};

const MEDIA_UPLOAD_CONFIG = {
  image: {
    resourceType: 'image',
    folderSegment: 'images',
    allowedFormats: new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']),
    label: 'image',
    formatToMime: (fmt) => (fmt === 'jpg' ? 'image/jpeg' : `image/${fmt}`),
  },
  video: {
    resourceType: 'video',
    folderSegment: 'videos',
    allowedFormats: new Set(['mp4', 'webm', 'mov']),
    label: 'video',
    formatToMime: (fmt) => (fmt === 'mov' ? 'video/quicktime' : `video/${fmt}`),
  },
  voice: {
    resourceType: 'video',
    folderSegment: 'voices',
    allowedFormats: new Set(Object.keys(VOICE_MIME_TYPES)),
    label: 'voice',
    formatToMime: (fmt) => VOICE_MIME_TYPES[fmt] || `audio/${fmt}`,
  },
};

const buildParticipantKey = (userIdA, userIdB) =>
  [userIdA.toString(), userIdB.toString()].sort().join('_');

const findRecipientId = (conversation, senderId) => {
  const recipient = (conversation?.participants || []).find(
    (participantId) => participantId.toString() !== senderId.toString()
  );
  return recipient ? recipient.toString() : null;
};

const deriveMessageStatus = (message) => {
  if (message.readAt) {
    return 'read';
  }
  if (message.deliveredAt) {
    return 'delivered';
  }
  return 'sent';
};

const formatLastMessage = (message) => {
  if (!message) {
    return null;
  }

  if (message.isDeleted) {
    return {
      ...message,
      text: null,
      media: null,
    };
  }

  return message;
};

const buildMediaDeliveryUrl = (media, resourceType) => {
  if (!media?.publicId) {
    return null;
  }

  const deliveryType =
    media.deliveryType === 'authenticated' ? 'authenticated' : 'upload';

  try {
    if (deliveryType === 'authenticated') {
      const expiresAt = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
      return cloudinary.utils.private_download_url(
        media.publicId,
        media.format || '',
        {
          resource_type: resourceType,
          type: 'authenticated',
          expires_at: expiresAt,
        }
      );
    }

    return cloudinary.url(media.publicId, {
      resource_type: resourceType,
      type: 'upload',
      ...(media.format ? { format: media.format } : {}),
      secure: true,
    });
  } catch {
    return null;
  }
};

const formatMessageMedia = (message) => {
  if (message.isDeleted || !message.media) {
    return null;
  }

  if (!['image', 'video', 'voice'].includes(message.type)) {
    return message.media;
  }

  const resourceType = message.type === 'image' ? 'image' : 'video';
  const deliveryUrl = buildMediaDeliveryUrl(message.media, resourceType);
  if (!deliveryUrl) {
    return message.media;
  }

  if (message.media.deliveryType === 'authenticated') {
    return { ...message.media, signedUrl: deliveryUrl };
  }

  return { ...message.media, url: deliveryUrl };
};

const formatHistoryMessage = (message) => ({
  _id: message._id,
  conversation: message.conversation,
  sender: message.sender,
  type: message.type,
  text: message.isDeleted ? null : message.text ?? null,
  media: formatMessageMedia(message),
  isDeleted: Boolean(message.isDeleted),
  deletedAt: message.deletedAt ?? null,
  editedAt: message.editedAt ?? null,
  deliveredAt: message.deliveredAt ?? null,
  readAt: message.readAt ?? null,
  status: deriveMessageStatus(message),
  createdAt: message.createdAt,
  updatedAt: message.updatedAt,
});

const isIdempotencyDuplicateError = (error) => {
  if (error?.code !== 11000) {
    return false;
  }

  if (error.keyPattern) {
    return Boolean(
      error.keyPattern.conversation &&
        error.keyPattern.sender &&
        error.keyPattern.clientMessageId
    );
  }

  return (
    typeof error.message === 'string' &&
    error.message.includes('clientMessageId')
  );
};

/**
 * Verifies that a conversation exists and that the given user is a participant.
 * @param {string} conversationId
 * @param {string} userId
 * @returns {Promise<object>}
 */
const verifyConversationParticipant = async (conversationId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    throw new AppError('Invalid conversation ID format.', 400);
  }

  const conversation = await Conversation.findById(conversationId)
    .select('participants')
    .lean();

  if (!conversation) {
    throw new AppError('Conversation not found.', 404);
  }

  const isParticipant = (conversation.participants || []).some(
    (participantId) => participantId.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new AppError('You are not a participant in this conversation.', 403);
  }

  return conversation;
};

/**
 * Retrieves an existing one-to-one conversation or creates a new one.
 * @param {string} currentUserId
 * @param {string} targetUserId
 * @returns {Promise<{ conversation: object, created: boolean }>}
 */
const getOrCreateConversation = async (currentUserId, targetUserId) => {
  if (currentUserId.toString() === targetUserId.toString()) {
    throw new AppError('You cannot start a conversation with yourself.', 400);
  }

  const targetUser = await User.findById(targetUserId).select('_id').lean();
  if (!targetUser) {
    throw new AppError('User not found.', 404);
  }

  const participantKey = buildParticipantKey(currentUserId, targetUserId);

  const existingConversation = await Conversation.findOne({ participantKey });
  if (existingConversation) {
    return {
      conversation: existingConversation,
      created: false,
    };
  }

  try {
    const conversation = await Conversation.create({
      participants: [currentUserId, targetUserId],
      participantKey,
      lastMessage: null,
      lastMessageAt: null,
    });

    return {
      conversation,
      created: true,
    };
  } catch (error) {
    // Handle race condition if a concurrent request created the same conversation first.
    if (error?.code === 11000) {
      const concurrentConversation = await Conversation.findOne({ participantKey });
      if (concurrentConversation) {
        return {
          conversation: concurrentConversation,
          created: false,
        };
      }
    }

    throw error;
  }
};

/**
 * Lists all conversations for the authenticated user with otherParticipant,
 * sanitized lastMessage, and unread message counts.
 * @param {string} currentUserId
 * @returns {Promise<Array<object>>}
 */
const getUserConversations = async (currentUserId) => {
  const conversations = await Conversation.find({ participants: currentUserId })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .populate({
      path: 'participants',
      select: '_id username lastSeen',
    })
    .populate({
      path: 'lastMessage',
      select:
        '_id sender type text media isDeleted deletedAt editedAt deliveredAt readAt createdAt',
    })
    .lean();

  if (conversations.length === 0) {
    return [];
  }

  const conversationIds = conversations.map((conv) => conv._id);
  const currentUserObjectId = new mongoose.Types.ObjectId(currentUserId);

  const unreadRows = await Message.aggregate([
    {
      $match: {
        conversation: { $in: conversationIds },
        sender: { $ne: currentUserObjectId },
        readAt: null,
        isDeleted: false,
      },
    },
    {
      $group: {
        _id: '$conversation',
        count: { $sum: 1 },
      },
    },
  ]);

  const unreadMap = new Map(
    unreadRows.map((row) => [row._id.toString(), row.count])
  );

  const currentUserIdStr = currentUserId.toString();

  return conversations.map((conv) => {
    const otherParticipant =
      (conv.participants || []).find(
        (participant) => participant._id.toString() !== currentUserIdStr
      ) || null;

    return {
      _id: conv._id,
      otherParticipant,
      lastMessage: formatLastMessage(conv.lastMessage),
      lastMessageAt: conv.lastMessageAt,
      unreadCount: unreadMap.get(conv._id.toString()) || 0,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    };
  });
};

/**
 * Retrieves paginated chronological message history for a conversation
 * after verifying the authenticated user is a participant.
 * @param {string} currentUserId
 * @param {string} conversationId
 * @param {number} [page]
 * @param {number} [limit]
 */
const getConversationMessages = async (
  currentUserId,
  conversationId,
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT
) => {
  await verifyConversationParticipant(conversationId, currentUserId);

  const normalizedPage =
    Number.isInteger(page) && page >= 1 ? page : DEFAULT_PAGE;
  const normalizedLimit =
    Number.isInteger(limit) && limit >= 1
      ? Math.min(limit, MAX_LIMIT)
      : DEFAULT_LIMIT;
  const skip = (normalizedPage - 1) * normalizedLimit;

  const [rawMessages, total] = await Promise.all([
    Message.find({ conversation: conversationId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(normalizedLimit)
      .populate({
        path: 'sender',
        select: '_id username',
      })
      .lean(),
    Message.countDocuments({ conversation: conversationId }),
  ]);

  const messages = rawMessages.reverse().map(formatHistoryMessage);

  return {
    messages,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / normalizedLimit),
    },
  };
};

/**
 * Verifies an uploaded media asset directly with Cloudinary before persistence.
 * @param {string} publicId
 * @param {string} conversationId
 * @param {'image'|'video'} mediaType
 */
const verifyMediaAsset = async (publicId, conversationId, mediaType) => {
  const config = MEDIA_UPLOAD_CONFIG[mediaType];
  if (!config) {
    throw new AppError('Unsupported media type.', 400);
  }

  if (typeof publicId !== 'string' || !publicId.trim()) {
    throw new AppError(`Media publicId is required.`, 400);
  }

  let asset;
  try {
    asset = await cloudinary.api.resource(publicId.trim(), {
      resource_type: config.resourceType,
      type: 'authenticated',
    });
  } catch (error) {
    const httpCode = error?.http_code || error?.error?.http_code;
    if (httpCode === 404) {
      throw new AppError(`Uploaded ${config.label} was not found.`, 404);
    }
    throw new AppError(`Unable to verify uploaded ${config.label}.`, 502);
  }

  if (!asset || asset.resource_type !== config.resourceType) {
    throw new AppError(`Uploaded asset must be a ${config.label}.`, 400);
  }

  if (asset.type && asset.type !== 'authenticated') {
    throw new AppError('Uploaded asset must use authenticated delivery.', 400);
  }

  const expectedFolder = `connectly/conversations/${conversationId}/${config.folderSegment}`;
  const matchesAssetFolder = asset.asset_folder === expectedFolder;
  const matchesPublicIdPrefix =
    typeof asset.public_id === 'string' &&
    asset.public_id.startsWith(`${expectedFolder}/`);

  if (!matchesAssetFolder && !matchesPublicIdPrefix) {
    throw new AppError(
      `Uploaded ${config.label} does not belong to this conversation.`,
      403
    );
  }

  const normalizedFormat =
    typeof asset.format === 'string' ? asset.format.toLowerCase() : '';
  if (!config.allowedFormats.has(normalizedFormat)) {
    throw new AppError(`Unsupported ${config.label} format.`, 400);
  }

  if (
    typeof asset.bytes !== 'number' ||
    asset.bytes <= 0 ||
    asset.bytes > MAX_MEDIA_SIZE_BYTES
  ) {
    throw new AppError(
      `Media size must be between 1 byte and 50 MB.`,
      400
    );
  }

  return {
    publicId: asset.public_id,
    resourceType: config.resourceType,
    deliveryType: 'authenticated',
    format: normalizedFormat,
    mimeType: config.formatToMime(normalizedFormat),
    size: asset.bytes,
    ...(typeof asset.duration === 'number' ? { duration: asset.duration } : {}),
    ...(typeof asset.width === 'number' ? { width: asset.width } : {}),
    ...(typeof asset.height === 'number' ? { height: asset.height } : {}),
  };
};

const verifyImageAsset = (publicId, conversationId) =>
  verifyMediaAsset(publicId, conversationId, 'image');

const verifyVideoAsset = (publicId, conversationId) =>
  verifyMediaAsset(publicId, conversationId, 'video');

const verifyVoiceAsset = (publicId, conversationId) =>
  verifyMediaAsset(publicId, conversationId, 'voice');

/**
 * Persists a new message in a verified conversation and updates conversation metadata.
 * Handles duplicate clientMessageId idempotently without re-updating the conversation.
 * @param {{ senderId: string, conversationId: string, type: string, text?: string, media?: object, clientMessageId: string }} payload
 * @returns {Promise<{ message: object, created: boolean }>}
 */
const createMessage = async ({
  senderId,
  conversationId,
  type,
  text,
  media,
  clientMessageId,
}) => {
  await verifyConversationParticipant(conversationId, senderId);

  const messagePayload = {
    conversation: conversationId,
    sender: senderId,
    type,
    clientMessageId,
  };

  if (type === 'image' || type === 'video' || type === 'voice') {
    // Avoid unnecessary Cloudinary API calls on idempotent client retries.
    const existingDuplicate = await Message.findOne({
      conversation: conversationId,
      sender: senderId,
      clientMessageId,
    })
      .populate({ path: 'sender', select: '_id username' })
      .lean();

    if (existingDuplicate) {
      return {
        message: formatHistoryMessage(existingDuplicate),
        created: false,
      };
    }

    const verifyMediaByType = {
      image: verifyImageAsset,
      video: verifyVideoAsset,
      voice: verifyVoiceAsset,
    };
    messagePayload.media = await verifyMediaByType[type](
      media?.publicId,
      conversationId
    );
  } else {
    if (text !== undefined) {
      messagePayload.text = text;
    }

    if (media !== undefined) {
      messagePayload.media = media;
    }
  }

  try {
    const savedMessage = await Message.create(messagePayload);

    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: savedMessage._id,
      lastMessageAt: savedMessage.createdAt,
    });

    if (typeof savedMessage.populate === 'function') {
      await savedMessage.populate({ path: 'sender', select: '_id username' });
    }

    const plainMessage =
      typeof savedMessage.toObject === 'function'
        ? savedMessage.toObject()
        : savedMessage;

    return {
      message: formatHistoryMessage(plainMessage),
      created: true,
    };
  } catch (error) {
    if (isIdempotencyDuplicateError(error)) {
      const existingMessage = await Message.findOne({
        conversation: conversationId,
        sender: senderId,
        clientMessageId,
      })
        .populate({ path: 'sender', select: '_id username' })
        .lean();

      if (existingMessage) {
        return {
          message: formatHistoryMessage(existingMessage),
          created: false,
        };
      }
    }

    throw error;
  }
};

/**
 * Edits an existing text message owned by the authenticated participant.
 * @param {{ messageId: string, userId: string, text: string }} payload
 */
const editMessage = async ({ messageId, userId, text }) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new AppError('Invalid message ID format.', 400);
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw new AppError('Message not found.', 404);
  }

  const conversation = await verifyConversationParticipant(
    message.conversation,
    userId
  );

  if (message.sender.toString() !== userId.toString()) {
    throw new AppError('You can only edit your own messages.', 403);
  }

  if (message.isDeleted) {
    throw new AppError('Deleted messages cannot be edited.', 400);
  }

  if (message.type !== 'text') {
    throw new AppError('Only text messages can be edited.', 400);
  }

  const trimmedText = typeof text === 'string' ? text.trim() : '';
  if (!trimmedText) {
    throw new AppError('Message text cannot be empty.', 400);
  }
  if (trimmedText.length > 5000) {
    throw new AppError('Message text cannot exceed 5000 characters.', 400);
  }

  message.text = trimmedText;
  message.editedAt = new Date();
  await message.save();

  if (typeof message.populate === 'function') {
    await message.populate({ path: 'sender', select: '_id username' });
  }

  const plainMessage =
    typeof message.toObject === 'function' ? message.toObject() : message;

  return {
    message: formatHistoryMessage(plainMessage),
    recipientId: findRecipientId(conversation, userId),
  };
};

/**
 * Soft-deletes a message owned by the authenticated participant (idempotent).
 * @param {{ messageId: string, userId: string }} payload
 */
const deleteMessage = async ({ messageId, userId }) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new AppError('Invalid message ID format.', 400);
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw new AppError('Message not found.', 404);
  }

  const conversation = await verifyConversationParticipant(
    message.conversation,
    userId
  );

  if (message.sender.toString() !== userId.toString()) {
    throw new AppError('You can only delete your own messages.', 403);
  }

  const alreadyDeleted = Boolean(message.isDeleted);
  if (!alreadyDeleted) {
    message.isDeleted = true;
    message.deletedAt = new Date();
    message.text = undefined;
    message.media = undefined;
    await message.save();
  }

  if (typeof message.populate === 'function') {
    await message.populate({ path: 'sender', select: '_id username' });
  }

  const plainMessage =
    typeof message.toObject === 'function' ? message.toObject() : message;

  return {
    message: formatHistoryMessage(plainMessage),
    deleted: !alreadyDeleted,
    recipientId: findRecipientId(conversation, userId),
  };
};

/**
 * Generates a signed Cloudinary upload configuration for authenticated media
 * in a conversation the authenticated user belongs to.
 * @param {{ conversationId: string, userId: string, mediaType: 'image'|'video' }} payload
 */
const createMediaUploadSignature = async ({
  conversationId,
  userId,
  mediaType,
}) => {
  const config = MEDIA_UPLOAD_CONFIG[mediaType];
  if (!config) {
    throw new AppError('Unsupported media type.', 400);
  }

  await verifyConversationParticipant(conversationId, userId);

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError('Media upload service is not configured.', 500);
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `connectly/conversations/${conversationId}/${config.folderSegment}`;
  const publicId = crypto.randomUUID();
  const deliveryType = 'authenticated';

  const signature = cloudinary.utils.api_sign_request(
    {
      folder,
      public_id: publicId,
      timestamp,
      type: deliveryType,
    },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    publicId,
    resourceType: config.resourceType,
    type: deliveryType,
  };
};

const createImageUploadSignature = ({ conversationId, userId }) =>
  createMediaUploadSignature({ conversationId, userId, mediaType: 'image' });

const createVideoUploadSignature = ({ conversationId, userId }) =>
  createMediaUploadSignature({ conversationId, userId, mediaType: 'video' });

const createVoiceUploadSignature = ({ conversationId, userId }) =>
  createMediaUploadSignature({ conversationId, userId, mediaType: 'voice' });

/**
 * Marks all unread messages sent by the other participant in a conversation as read.
 * @param {{ conversationId: string, userId: string }} payload
 */
const markConversationAsRead = async ({ conversationId, userId }) => {
  const conversation = await verifyConversationParticipant(
    conversationId,
    userId
  );

  const now = new Date();
  const baseFilter = {
    conversation: conversationId,
    sender: { $ne: userId },
    readAt: null,
  };

  const [undeliveredResult, deliveredResult] = await Promise.all([
    Message.updateMany(
      { ...baseFilter, deliveredAt: null },
      { $set: { deliveredAt: now, readAt: now } }
    ),
    Message.updateMany(
      { ...baseFilter, deliveredAt: { $ne: null } },
      { $set: { readAt: now } }
    ),
  ]);

  const modifiedCount =
    (undeliveredResult?.modifiedCount || 0) +
    (deliveredResult?.modifiedCount || 0);

  return {
    conversationId: conversationId.toString(),
    readAt: now.toISOString(),
    modifiedCount,
    recipientId: findRecipientId(conversation, userId),
  };
};

module.exports = {
  verifyConversationParticipant,
  verifyImageAsset,
  verifyVideoAsset,
  verifyVoiceAsset,
  getOrCreateConversation,
  getUserConversations,
  getConversationMessages,
  createMessage,
  editMessage,
  deleteMessage,
  createImageUploadSignature,
  createVideoUploadSignature,
  createVoiceUploadSignature,
  markConversationAsRead,
  buildParticipantKey,
};
