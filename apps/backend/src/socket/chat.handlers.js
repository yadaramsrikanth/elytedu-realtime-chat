const mongoose = require('mongoose');
const chatService = require('../modules/chat/chat.service');

const MAX_TEXT_LENGTH = 5000;
const MAX_CLIENT_MESSAGE_ID_LENGTH = 128;
const MAX_PUBLIC_ID_LENGTH = 255;

const sendAck = (ack, payload) => {
  if (typeof ack === 'function') {
    ack(payload);
  }
};

const validateMessagePayload = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return 'Invalid message payload.';
  }

  const { conversationId, clientMessageId, type, text, media } = payload;

  if (
    typeof conversationId !== 'string' ||
    !mongoose.Types.ObjectId.isValid(conversationId)
  ) {
    return 'Invalid conversation ID.';
  }

  if (
    typeof clientMessageId !== 'string' ||
    !clientMessageId.trim() ||
    clientMessageId.trim().length > MAX_CLIENT_MESSAGE_ID_LENGTH
  ) {
    return 'Invalid clientMessageId.';
  }

  if (type === 'text') {
    if (typeof text !== 'string') {
      return 'Message text is required.';
    }

    const trimmedText = text.trim();
    if (!trimmedText) {
      return 'Message text cannot be empty.';
    }

    if (trimmedText.length > MAX_TEXT_LENGTH) {
      return `Message text cannot exceed ${MAX_TEXT_LENGTH} characters.`;
    }

    return null;
  }

  if (type === 'image' || type === 'video' || type === 'voice') {
    const label =
      type === 'voice' ? 'Voice' : type === 'video' ? 'Video' : 'Image';
    if (text !== undefined && text !== null && String(text).trim() !== '') {
      return `${label} messages cannot include text.`;
    }

    if (!media || typeof media !== 'object' || Array.isArray(media)) {
      return `${label} media metadata is required.`;
    }

    if (type === 'video' || type === 'voice') {
      const unexpectedKeys = Object.keys(media).filter((key) => key !== 'publicId');
      if (unexpectedKeys.length > 0) {
        return `Unexpected ${type} media metadata.`;
      }
    }

    if (
      typeof media.publicId !== 'string' ||
      !media.publicId.trim() ||
      media.publicId.trim().length > MAX_PUBLIC_ID_LENGTH
    ) {
      return `Invalid ${type} publicId.`;
    }

    return null;
  }

  return 'Unsupported message type.';
};

/**
 * Registers real-time chat event handlers for an authenticated socket.
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 */
const registerChatHandlers = (io, socket) => {
  socket.on('message:send', async (payload, ack) => {
    const validationError = validateMessagePayload(payload);
    if (validationError) {
      return sendAck(ack, {
        success: false,
        message: validationError,
      });
    }

    const senderId = socket.user.id;
    const { conversationId, clientMessageId, type, text, media } = payload;

    const servicePayload = {
      senderId,
      conversationId,
      type,
      clientMessageId: clientMessageId.trim(),
    };

    if (type === 'text') {
      servicePayload.text = text.trim();
    } else if (type === 'image' || type === 'video' || type === 'voice') {
      // Forward only publicId; server verifies authoritative metadata with Cloudinary.
      servicePayload.media = { publicId: media.publicId.trim() };
    }

    try {
      const { message, created } = await chatService.createMessage(servicePayload);

      if (created) {
        const conversation = await chatService.verifyConversationParticipant(
          conversationId,
          senderId
        );

        const recipientId = (conversation.participants || []).find(
          (participantId) => participantId.toString() !== senderId.toString()
        );

        if (recipientId) {
          io.to(`user:${recipientId.toString()}`).emit('message:new', {
            message,
          });
        }
      }

      return sendAck(ack, {
        success: true,
        data: { message },
      });
    } catch (error) {
      if (error?.isOperational) {
        return sendAck(ack, {
          success: false,
          message: error.message,
        });
      }

      if (error?.name === 'ValidationError') {
        return sendAck(ack, {
          success: false,
          message: 'Invalid message payload.',
        });
      }

      if (process.env.NODE_ENV !== 'production') {
        console.error('Socket message:send error:', error);
      }

      return sendAck(ack, {
        success: false,
        message: 'Failed to send message. Please try again.',
      });
    }
  });
};

module.exports = registerChatHandlers;
