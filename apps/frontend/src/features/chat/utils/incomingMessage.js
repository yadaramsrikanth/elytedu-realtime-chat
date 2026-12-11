/**
 * Appends a normalized message if its ID is not already present.
 * @param {Array<object>} existingMessages
 * @param {object} incomingMessage
 * @returns {Array<object>}
 */
export const appendMessageUnique = (existingMessages, incomingMessage) => {
  if (!incomingMessage?.id) {
    return existingMessages;
  }

  if (existingMessages.some((msg) => msg.id === incomingMessage.id)) {
    return existingMessages;
  }

  return [...existingMessages, incomingMessage];
};

/**
 * Updates the matching conversation's lastMessage/lastMessageAt, moves it to
 * the top, and increments unreadCount only if it is not the active conversation.
 * Leaves unrelated conversations untouched and safely ignores unknown IDs.
 * @param {Array<object>} conversations
 * @param {object} rawMessage
 * @param {string|null} activeConversationId
 * @returns {Array<object>}
 */
export const applyIncomingMessageToConversations = (
  conversations,
  rawMessage,
  activeConversationId
) => {
  if (!rawMessage?.conversation) {
    return conversations;
  }

  const targetId = rawMessage.conversation.toString();
  const matchingConv = conversations.find(
    (conv) => conv._id?.toString() === targetId
  );

  if (!matchingConv) {
    return conversations;
  }

  const isActive =
    Boolean(activeConversationId) &&
    activeConversationId.toString() === targetId;

  const updatedConv = {
    ...matchingConv,
    lastMessage: rawMessage,
    lastMessageAt: rawMessage.createdAt,
    unreadCount: isActive ? 0 : (matchingConv.unreadCount || 0) + 1,
  };

  return [
    updatedConv,
    ...conversations.filter((conv) => conv._id?.toString() !== targetId),
  ];
};

/**
 * Replaces an existing message in a list by ID without appending unknown IDs.
 * @param {Array<object>} existingMessages
 * @param {object} updatedMessage
 * @returns {Array<object>}
 */
export const replaceMessageInList = (existingMessages, updatedMessage) => {
  if (!updatedMessage?.id) {
    return existingMessages;
  }

  let didUpdate = false;
  const nextMessages = existingMessages.map((msg) => {
    if (msg.id === updatedMessage.id) {
      didUpdate = true;
      return updatedMessage;
    }
    return msg;
  });

  return didUpdate ? nextMessages : existingMessages;
};

/**
 * Updates a conversation's lastMessage preview when the mutated message
 * matches its current latest message, leaving unrelated conversations untouched.
 * @param {Array<object>} conversations
 * @param {object} rawMessage
 * @returns {Array<object>}
 */
export const applyMessageMutationToConversations = (conversations, rawMessage) => {
  if (!rawMessage?._id || !rawMessage?.conversation) {
    return conversations;
  }

  const targetConvId = rawMessage.conversation.toString();
  const targetMsgId = rawMessage._id.toString();

  return conversations.map((conv) => {
    if (conv._id?.toString() !== targetConvId) {
      return conv;
    }

    if (conv.lastMessage?._id?.toString() !== targetMsgId) {
      return conv;
    }

    return {
      ...conv,
      lastMessage: rawMessage,
      lastMessageAt: rawMessage.lastMessageAt || conv.lastMessageAt,
    };
  });
};
