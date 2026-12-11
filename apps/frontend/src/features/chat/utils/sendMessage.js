import { normalizeMessage } from './messageMapper.js';

const DEFAULT_ACK_TIMEOUT_MS = 15000;

/**
 * Emits a text message over Socket.IO and resolves with the acknowledged,
 * normalized message or a safe user-facing error.
 * @param {{ socketClient: object, conversationId: string, text: string, currentUserId: string }} params
 * @returns {Promise<{ success: boolean, rawMessage?: object, normalizedMessage?: object, error?: string }>}
 */
export const emitTextMessage = ({
  socketClient,
  conversationId,
  text,
  currentUserId,
}) => {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed) {
    return Promise.resolve({
      success: false,
      error: 'Message text cannot be empty.',
    });
  }

  if (!conversationId) {
    return Promise.resolve({
      success: false,
      error: 'No conversation selected.',
    });
  }

  if (!socketClient?.connected) {
    return Promise.resolve({
      success: false,
      error: 'Unable to send message. You are currently disconnected.',
    });
  }

  const clientMessageId = crypto.randomUUID();

  return new Promise((resolve) => {
    socketClient.emit(
      'message:send',
      {
        conversationId,
        clientMessageId,
        type: 'text',
        text: trimmed,
      },
      (ack) => {
        if (!ack?.success || !ack?.data?.message) {
          resolve({
            success: false,
            error: ack?.message || 'Failed to send message. Please try again.',
          });
          return;
        }

        const rawMessage = ack.data.message;
        const normalizedMessage = normalizeMessage(rawMessage, currentUserId);
        resolve({
          success: true,
          rawMessage,
          normalizedMessage,
        });
      }
    );
  });
};

const emitMediaMessage = ({
  socketClient,
  conversationId,
  mediaType,
  publicId,
  clientMessageId,
  currentUserId,
  timeoutMs = DEFAULT_ACK_TIMEOUT_MS,
}) => {
  const label = mediaType === 'video' ? 'video' : 'image';
  const trimmedPublicId = typeof publicId === 'string' ? publicId.trim() : '';
  if (!trimmedPublicId) {
    return Promise.resolve({
      success: false,
      error: `Uploaded ${label} reference is missing.`,
    });
  }

  if (!conversationId) {
    return Promise.resolve({
      success: false,
      error: 'No conversation selected.',
    });
  }

  if (!socketClient?.connected) {
    return Promise.resolve({
      success: false,
      error: `Unable to send ${label}. You are currently disconnected.`,
    });
  }

  const resolvedClientMessageId = clientMessageId || crypto.randomUUID();

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      resolve({
        success: false,
        error: 'Message delivery timed out. Please try again.',
      });
    }, timeoutMs);

    socketClient.emit(
      'message:send',
      {
        conversationId,
        clientMessageId: resolvedClientMessageId,
        type: mediaType,
        media: {
          publicId: trimmedPublicId,
        },
      },
      (ack) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);

        if (!ack?.success || !ack?.data?.message) {
          resolve({
            success: false,
            error: ack?.message || `Failed to send ${label} message. Please try again.`,
          });
          return;
        }

        const rawMessage = ack.data.message;
        const normalizedMessage = normalizeMessage(rawMessage, currentUserId);
        resolve({
          success: true,
          rawMessage,
          normalizedMessage,
        });
      }
    );
  });
};

/**
 * Emits an image message (publicId only) over Socket.IO with acknowledgement timeout
 * and retry-friendly clientMessageId support.
 * @param {{ socketClient: object, conversationId: string, publicId: string, clientMessageId?: string, currentUserId: string, timeoutMs?: number }} params
 * @returns {Promise<{ success: boolean, rawMessage?: object, normalizedMessage?: object, error?: string }>}
 */
export const emitImageMessage = (params) =>
  emitMediaMessage({ ...params, mediaType: 'image' });

/**
 * Emits a video message (publicId only) over Socket.IO with acknowledgement timeout
 * and retry-friendly clientMessageId support.
 * @param {{ socketClient: object, conversationId: string, publicId: string, clientMessageId?: string, currentUserId: string, timeoutMs?: number }} params
 * @returns {Promise<{ success: boolean, rawMessage?: object, normalizedMessage?: object, error?: string }>}
 */
export const emitVideoMessage = (params) =>
  emitMediaMessage({ ...params, mediaType: 'video' });

/**
 * Emits a voice message (publicId only) over Socket.IO with acknowledgement timeout
 * and retry-friendly clientMessageId support.
 * @param {{ socketClient: object, conversationId: string, publicId: string, clientMessageId?: string, currentUserId: string, timeoutMs?: number }} params
 * @returns {Promise<{ success: boolean, rawMessage?: object, normalizedMessage?: object, error?: string }>}
 */
export const emitVoiceMessage = (params) =>
  emitMediaMessage({ ...params, mediaType: 'voice' });
