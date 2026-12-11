const formatTimestamp = (isoDate) => {
  if (!isoDate) {
    return '';
  }

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

/**
 * Normalizes a backend Message document into the UI message shape.
 * @param {object} message
 * @param {string} currentUserId
 */
export const normalizeMessage = (message, currentUserId) => {
  const senderId =
    typeof message.sender === 'object' && message.sender !== null
      ? message.sender._id || message.sender.id
      : message.sender;

  const isDeleted = Boolean(message.isDeleted);
  const status =
    message.status ||
    (message.readAt ? 'read' : message.deliveredAt ? 'delivered' : 'sent');

  return {
    id: message._id || message.id,
    conversation: message.conversation,
    sender:
      currentUserId && senderId?.toString() === currentUserId.toString()
        ? 'me'
        : 'them',
    senderInfo:
      typeof message.sender === 'object' && message.sender !== null
        ? message.sender
        : null,
    type: message.type,
    text: isDeleted ? 'This message was deleted' : message.text ?? '',
    media: isDeleted ? null : message.media ?? null,
    isDeleted,
    deletedAt: message.deletedAt ?? null,
    editedAt: message.editedAt ?? null,
    deliveredAt: message.deliveredAt ?? null,
    readAt: message.readAt ?? null,
    timestamp: formatTimestamp(message.createdAt),
    createdAt: message.createdAt,
    status,
  };
};
