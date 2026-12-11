import axiosClient from '../../../api/axiosClient.js';

/**
 * Fetches registered users excluding the authenticated user.
 * @param {{ search?: string, page?: number, limit?: number }} [params]
 */
export const fetchUsers = async (params = {}) => {
  const response = await axiosClient.get('/api/v1/users', { params });
  return response.data;
};

/**
 * Fetches all conversations for the authenticated user.
 */
export const fetchConversations = async () => {
  const response = await axiosClient.get('/api/v1/chat/conversations');
  return response.data;
};

/**
 * Retrieves an existing 1:1 conversation with userId or creates a new one.
 * @param {string} userId
 */
export const getOrCreateConversation = async (userId) => {
  const response = await axiosClient.post(`/api/v1/chat/conversations/${userId}`);
  return response.data;
};

/**
 * Fetches paginated message history for a conversation.
 * @param {string} conversationId
 * @param {{ page?: number, limit?: number }} [params]
 */
export const fetchConversationMessages = async (conversationId, params = {}) => {
  const response = await axiosClient.get(
    `/api/v1/chat/conversations/${conversationId}/messages`,
    { params }
  );
  return response.data;
};

/**
 * Edits an existing text message via PATCH /api/v1/chat/messages/:messageId.
 * @param {string} messageId
 * @param {string} text
 */
export const editMessage = async (messageId, text) => {
  const response = await axiosClient.patch(`/api/v1/chat/messages/${messageId}`, {
    text,
  });
  return response.data;
};

/**
 * Soft-deletes a message via DELETE /api/v1/chat/messages/:messageId.
 * @param {string} messageId
 */
export const deleteMessage = async (messageId) => {
  const response = await axiosClient.delete(`/api/v1/chat/messages/${messageId}`);
  return response.data;
};

/**
 * Requests a signed Cloudinary image upload configuration for a conversation.
 * @param {string} conversationId
 */
export const requestImageUploadSignature = async (conversationId) => {
  const response = await axiosClient.post(
    `/api/v1/chat/conversations/${conversationId}/uploads/signature`
  );
  return response.data;
};

/**
 * Requests a signed Cloudinary video upload configuration for a conversation.
 * @param {string} conversationId
 */
export const requestVideoUploadSignature = async (conversationId) => {
  const response = await axiosClient.post(
    `/api/v1/chat/conversations/${conversationId}/videos/signature`
  );
  return response.data;
};

/**
 * Requests a signed Cloudinary voice upload configuration for a conversation.
 * @param {string} conversationId
 */
export const requestVoiceUploadSignature = async (conversationId) => {
  const response = await axiosClient.post(
    `/api/v1/chat/conversations/${conversationId}/voices/signature`
  );
  return response.data;
};

/**
 * Marks all unread incoming messages in a conversation as read.
 * @param {string} conversationId
 */
export const markConversationAsRead = async (conversationId) => {
  const response = await axiosClient.patch(
    `/api/v1/chat/conversations/${conversationId}/read`
  );
  return response.data;
};
