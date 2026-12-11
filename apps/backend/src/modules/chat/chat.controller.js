const chatService = require('./chat.service');
const { sendSuccess } = require('../../utils/apiResponse');

const getUserConversations = async (req, res, next) => {
  try {
    const conversations = await chatService.getUserConversations(req.user.id);
    return sendSuccess(
      res,
      200,
      'Conversations retrieved successfully.',
      { conversations }
    );
  } catch (error) {
    return next(error);
  }
};

const getOrCreateConversation = async (req, res, next) => {
  try {
    const { conversation, created } = await chatService.getOrCreateConversation(
      req.user.id,
      req.params.userId
    );

    return sendSuccess(
      res,
      created ? 201 : 200,
      created
        ? 'Conversation created successfully.'
        : 'Conversation retrieved successfully.',
      { conversation }
    );
  } catch (error) {
    return next(error);
  }
};

const getConversationMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { page, limit } = req.query;

    const data = await chatService.getConversationMessages(
      req.user.id,
      conversationId,
      page,
      limit
    );

    return sendSuccess(res, 200, 'Messages retrieved successfully.', data);
  } catch (error) {
    return next(error);
  }
};

const editMessage = async (req, res, next) => {
  try {
    const { message, recipientId } = await chatService.editMessage({
      messageId: req.params.messageId,
      userId: req.user.id,
      text: req.body.text,
    });

    const io = req.app.get('io');
    if (io && recipientId) {
      io.to(`user:${recipientId}`).emit('message:updated', { message });
    }

    return sendSuccess(res, 200, 'Message updated successfully.', { message });
  } catch (error) {
    return next(error);
  }
};

const deleteMessage = async (req, res, next) => {
  try {
    const { message, deleted, recipientId } = await chatService.deleteMessage({
      messageId: req.params.messageId,
      userId: req.user.id,
    });

    const io = req.app.get('io');
    if (io && deleted && recipientId) {
      io.to(`user:${recipientId}`).emit('message:deleted', { message });
    }

    return sendSuccess(res, 200, 'Message deleted successfully.', { message });
  } catch (error) {
    return next(error);
  }
};

const createImageUploadSignature = async (req, res, next) => {
  try {
    const data = await chatService.createImageUploadSignature({
      conversationId: req.params.conversationId,
      userId: req.user.id,
    });

    return sendSuccess(
      res,
      200,
      'Upload signature generated successfully.',
      data
    );
  } catch (error) {
    return next(error);
  }
};

const createVideoUploadSignature = async (req, res, next) => {
  try {
    const data = await chatService.createVideoUploadSignature({
      conversationId: req.params.conversationId,
      userId: req.user.id,
    });

    return sendSuccess(
      res,
      200,
      'Video upload signature generated successfully.',
      data
    );
  } catch (error) {
    return next(error);
  }
};

const createVoiceUploadSignature = async (req, res, next) => {
  try {
    const data = await chatService.createVoiceUploadSignature({
      conversationId: req.params.conversationId,
      userId: req.user.id,
    });

    return sendSuccess(
      res,
      200,
      'Voice upload signature generated successfully.',
      data
    );
  } catch (error) {
    return next(error);
  }
};

const markConversationAsRead = async (req, res, next) => {
  try {
    const { conversationId, readAt, modifiedCount, recipientId } =
      await chatService.markConversationAsRead({
        conversationId: req.params.conversationId,
        userId: req.user.id,
      });

    const io = req.app.get('io');
    if (io && modifiedCount > 0 && recipientId) {
      io.to(`user:${recipientId}`).emit('messages:read', {
        conversationId,
        readAt,
      });
    }

    return sendSuccess(res, 200, 'Messages marked as read.', {
      conversationId,
      readAt,
      modifiedCount,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getUserConversations,
  getOrCreateConversation,
  getConversationMessages,
  editMessage,
  deleteMessage,
  createImageUploadSignature,
  createVideoUploadSignature,
  createVoiceUploadSignature,
  markConversationAsRead,
};
