const express = require('express');
const authMiddleware = require('../auth/auth.middleware');
const {
  conversationUserValidation,
  conversationMessagesValidation,
  messageIdValidation,
  editMessageValidation,
  conversationUploadSignatureValidation,
  conversationIdValidation,
} = require('./chat.validation');
const chatController = require('./chat.controller');

const router = express.Router();

router.get('/conversations', authMiddleware, chatController.getUserConversations);

router.post(
  '/conversations/:userId',
  authMiddleware,
  conversationUserValidation,
  chatController.getOrCreateConversation
);

router.get(
  '/conversations/:conversationId/messages',
  authMiddleware,
  conversationMessagesValidation,
  chatController.getConversationMessages
);

router.patch(
  '/conversations/:conversationId/read',
  authMiddleware,
  conversationIdValidation,
  chatController.markConversationAsRead
);

router.post(
  '/conversations/:conversationId/uploads/signature',
  authMiddleware,
  conversationUploadSignatureValidation,
  chatController.createImageUploadSignature
);

router.post(
  '/conversations/:conversationId/videos/signature',
  authMiddleware,
  conversationUploadSignatureValidation,
  chatController.createVideoUploadSignature
);

router.post(
  '/conversations/:conversationId/voices/signature',
  authMiddleware,
  conversationUploadSignatureValidation,
  chatController.createVoiceUploadSignature
);

router.patch(
  '/messages/:messageId',
  authMiddleware,
  editMessageValidation,
  chatController.editMessage
);

router.delete(
  '/messages/:messageId',
  authMiddleware,
  messageIdValidation,
  chatController.deleteMessage
);

module.exports = router;
