import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChatHeader from '../components/ChatHeader';
import ActiveConversation from '../components/ActiveConversation';
import DirectoryPanel from '../components/DirectoryPanel';
import { getAuthenticatedUser } from '../../auth/api/authApi';
import {
  deleteMessage,
  editMessage,
  fetchConversationMessages,
  fetchConversations,
  fetchUsers,
  getOrCreateConversation,
  markConversationAsRead,
} from '../api/chatApi';
import { normalizeMessage } from '../utils/messageMapper';
import {
  emitImageMessage,
  emitTextMessage,
  emitVideoMessage,
  emitVoiceMessage,
} from '../utils/sendMessage';
import {
  appendMessageUnique,
  applyIncomingMessageToConversations,
  applyMessageMutationToConversations,
  replaceMessageInList,
} from '../utils/incomingMessage';
import { connectSocket, disconnectSocket, socket } from '../../../socket/socket';

const getCachedUser = () => {
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id && parsed?.username) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed localStorage entries.
  }
  return null;
};

function ChatPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(() =>
    Boolean(localStorage.getItem('token'))
  );
  const [directoryError, setDirectoryError] = useState('');
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesPagination, setMessagesPagination] = useState(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [sendError, setSendError] = useState('');
  const [currentUser, setCurrentUser] = useState(() => getCachedUser());
  const [isLoadingUser, setIsLoadingUser] = useState(() =>
    Boolean(localStorage.getItem('token') && !getCachedUser())
  );

  const currentUserIdRef = useRef(currentUser?.id || currentUser?._id || '');
  const activeConversationIdRef = useRef(selectedConversationId);
  const inFlightReadConvRef = useRef(new Set());

  const markActiveConversationRead = async (conversationId) => {
    if (!conversationId) {
      return;
    }
    const convKey = conversationId.toString();
    if (inFlightReadConvRef.current.has(convKey)) {
      return;
    }

    inFlightReadConvRef.current.add(convKey);
    try {
      await markConversationAsRead(convKey);
      setConversations((prev) =>
        prev.map((conv) =>
          conv._id?.toString() === convKey ? { ...conv, unreadCount: 0 } : conv
        )
      );
    } catch {
      // Keep UI responsive if read-sync fails; next open/refresh will retry.
    } finally {
      inFlightReadConvRef.current.delete(convKey);
    }
  };

  useEffect(() => {
    currentUserIdRef.current = currentUser?.id || currentUser?._id || '';
  }, [currentUser]);

  useEffect(() => {
    activeConversationIdRef.current = selectedConversationId;
  }, [selectedConversationId]);

  // Confirm session via /api/v1/auth/me before loading users, conversations, and socket.
  useEffect(() => {
    let isMounted = true;
    const token = localStorage.getItem('token');
    if (!token) {
      return undefined;
    }

    getAuthenticatedUser()
      .then(async (authResponse) => {
        const user = authResponse?.data?.user;
        if (!isMounted || !user?.id) {
          return;
        }

        currentUserIdRef.current = user.id;
        setCurrentUser(user);
        localStorage.setItem('user', JSON.stringify(user));
        setIsLoadingUser(false);
        connectSocket();

        try {
          const [usersRes, conversationsRes] = await Promise.all([
            fetchUsers({ limit: 50 }),
            fetchConversations(),
          ]);

          if (!isMounted) {
            return;
          }

          setUsers(usersRes?.data?.users || []);
          setConversations(conversationsRes?.data?.conversations || []);
          setDirectoryError('');
        } catch {
          if (isMounted) {
            setDirectoryError('Unable to load directory. Please try again.');
          }
        } finally {
          if (isMounted) {
            setIsLoadingDirectory(false);
          }
        }
      })
      .catch(() => {
        // 401 is handled centrally by axiosClient; ensure socket is not left connected.
        disconnectSocket();
        if (isMounted) {
          setIsLoadingUser(false);
          setIsLoadingDirectory(false);
          setDirectoryError('Unable to verify session.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Load persisted message history whenever the selected conversation changes.
  useEffect(() => {
    if (!selectedConversationId) {
      return undefined;
    }

    let isActive = true;

    fetchConversationMessages(selectedConversationId, { page: 1, limit: 20 })
      .then((response) => {
        if (!isActive) {
          return;
        }

        const rawMessages = response?.data?.messages || [];
        const userId = currentUserIdRef.current;
        const normalizedHistory = rawMessages.map((msg) =>
          normalizeMessage(msg, userId)
        );

        // Merge instead of overwriting so messages received while loading are preserved.
        setMessages((prev) => {
          const fetchedIds = new Set(normalizedHistory.map((m) => m.id));
          const newerInMemory = prev.filter((m) => !fetchedIds.has(m.id));
          return [...normalizedHistory, ...newerInMemory];
        });
        setMessagesPagination(response?.data?.pagination || null);
        setMessagesError('');

        const hasUnreadIncoming = rawMessages.some((msg) => {
          const senderId =
            typeof msg.sender === 'object' && msg.sender !== null
              ? msg.sender._id || msg.sender.id
              : msg.sender;
          return (
            senderId &&
            userId &&
            senderId.toString() !== userId.toString() &&
            !msg.readAt
          );
        });
        if (hasUnreadIncoming) {
          markActiveConversationRead(selectedConversationId);
        }
      })
      .catch(() => {
        if (!isActive) {
          return;
        }
        setMessages([]);
        setMessagesPagination(null);
        setMessagesError('Unable to load message history. Please try again.');
      })
      .finally(() => {
        if (isActive) {
          setIsLoadingMessages(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [selectedConversationId]);

  const authenticatedUserId = currentUser?.id || currentUser?._id || '';

  // Subscribe to real-time incoming messages once the user is authenticated.
  useEffect(() => {
    if (!authenticatedUserId || !socket) {
      return undefined;
    }

    const handleIncomingMessage = (payload) => {
      const rawMessage = payload?.message;
      if (!rawMessage?._id || !rawMessage?.conversation) {
        return;
      }

      const activeConvId = activeConversationIdRef.current;
      const normalized = normalizeMessage(rawMessage, currentUserIdRef.current);

      if (
        activeConvId &&
        rawMessage.conversation.toString() === activeConvId.toString()
      ) {
        setMessages((prev) => appendMessageUnique(prev, normalized));
        const senderId =
          typeof rawMessage.sender === 'object' && rawMessage.sender !== null
            ? rawMessage.sender._id || rawMessage.sender.id
            : rawMessage.sender;
        if (
          senderId &&
          currentUserIdRef.current &&
          senderId.toString() !== currentUserIdRef.current.toString()
        ) {
          markActiveConversationRead(activeConvId);
        }
      }

      setConversations((prev) =>
        applyIncomingMessageToConversations(prev, rawMessage, activeConvId)
      );
    };

    const handleMessagesRead = (payload) => {
      const { conversationId, readAt } = payload || {};
      if (!conversationId) {
        return;
      }

      const activeConvId = activeConversationIdRef.current;
      if (
        activeConvId &&
        conversationId.toString() === activeConvId.toString()
      ) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.sender === 'me' && !msg.readAt
              ? { ...msg, readAt: readAt || new Date().toISOString(), status: 'read' }
              : msg
          )
        );
      }
    };

    const handleMessageMutation = (payload) => {
      const rawMessage = payload?.message;
      if (!rawMessage?._id || !rawMessage?.conversation) {
        return;
      }

      const activeConvId = activeConversationIdRef.current;
      if (
        activeConvId &&
        rawMessage.conversation.toString() === activeConvId.toString()
      ) {
        const normalized = normalizeMessage(rawMessage, currentUserIdRef.current);
        setMessages((prev) => replaceMessageInList(prev, normalized));
      }

      setConversations((prev) =>
        applyMessageMutationToConversations(prev, rawMessage)
      );
    };

    socket.on('message:new', handleIncomingMessage);
    socket.on('message:updated', handleMessageMutation);
    socket.on('message:deleted', handleMessageMutation);
    socket.on('messages:read', handleMessagesRead);

    return () => {
      socket.off('message:new', handleIncomingMessage);
      socket.off('message:updated', handleMessageMutation);
      socket.off('message:deleted', handleMessageMutation);
      socket.off('messages:read', handleMessagesRead);
    };
  }, [authenticatedUserId]);

  const quickStartUsers = useMemo(() => users.slice(0, 3), [users]);

  const selectConversation = (conversationId, user) => {
    if (conversationId !== selectedConversationId) {
      setMessages([]);
      setMessagesPagination(null);
      setMessagesError('');
      setSendError('');
      setIsLoadingMessages(true);
    }
    activeConversationIdRef.current = conversationId;
    setSelectedConversationId(conversationId);
    setSelectedUser(user);
  };

  const handleSelectUser = async (userId, userObj = null) => {
    const targetUser =
      userObj ||
      users.find((u) => u._id === userId) ||
      conversations.find((c) => c.otherParticipant?._id === userId)?.otherParticipant ||
      null;

    if (!targetUser) {
      return;
    }

    // Reuse an existing conversation if one already exists with this participant.
    const existingConv = conversations.find(
      (conv) => conv.otherParticipant?._id === userId
    );

    if (existingConv) {
      selectConversation(existingConv._id, existingConv.otherParticipant || targetUser);
      setConversations((prev) =>
        prev.map((conv) =>
          conv._id === existingConv._id ? { ...conv, unreadCount: 0 } : conv
        )
      );
      if ((existingConv.unreadCount || 0) > 0) {
        markActiveConversationRead(existingConv._id);
      }
      return;
    }

    try {
      const response = await getOrCreateConversation(userId);
      const createdConv = response?.data?.conversation;
      if (!createdConv?._id) {
        return;
      }

      const normalizedConv = {
        _id: createdConv._id,
        otherParticipant: targetUser,
        lastMessage: createdConv.lastMessage ?? null,
        lastMessageAt: createdConv.lastMessageAt ?? null,
        unreadCount: 0,
        createdAt: createdConv.createdAt,
        updatedAt: createdConv.updatedAt,
      };

      setConversations((prev) => {
        if (prev.some((c) => c._id === createdConv._id)) {
          return prev;
        }
        return [normalizedConv, ...prev];
      });

      selectConversation(createdConv._id, targetUser);
    } catch {
      setDirectoryError('Unable to open conversation. Please try again.');
    }
  };

  const handleSendMessage = async (text) => {
    const targetConversationId = selectedConversationId;
    if (!targetConversationId) {
      return false;
    }

    setSendError('');

    const result = await emitTextMessage({
      socketClient: socket,
      conversationId: targetConversationId,
      text,
      currentUserId: currentUserIdRef.current,
    });

    if (!result.success) {
      setSendError(result.error || 'Failed to send message. Please try again.');
      return false;
    }

    const { rawMessage, normalizedMessage } = result;

    if (activeConversationIdRef.current === targetConversationId) {
      setMessages((prev) => appendMessageUnique(prev, normalizedMessage));
    }

    setConversations((prev) => {
      const matchingConv = prev.find((c) => c._id === rawMessage.conversation);
      if (!matchingConv) {
        return prev;
      }

      const updatedConv = {
        ...matchingConv,
        lastMessage: rawMessage,
        lastMessageAt: rawMessage.createdAt,
      };

      return [
        updatedConv,
        ...prev.filter((c) => c._id !== rawMessage.conversation),
      ];
    });

    return true;
  };

  const sendMediaMessage = async (emitter, publicId, clientMessageId, fallbackError) => {
    const targetConversationId = selectedConversationId;
    if (!targetConversationId) {
      return false;
    }

    setSendError('');

    const result = await emitter({
      socketClient: socket,
      conversationId: targetConversationId,
      publicId,
      clientMessageId,
      currentUserId: currentUserIdRef.current,
    });

    if (!result.success) {
      setSendError(result.error || fallbackError);
      return false;
    }

    const { rawMessage, normalizedMessage } = result;

    if (activeConversationIdRef.current === targetConversationId) {
      setMessages((prev) => appendMessageUnique(prev, normalizedMessage));
    }

    setConversations((prev) => {
      const matchingConv = prev.find((c) => c._id === rawMessage.conversation);
      if (!matchingConv) {
        return prev;
      }

      const updatedConv = {
        ...matchingConv,
        lastMessage: rawMessage,
        lastMessageAt: rawMessage.createdAt,
      };

      return [
        updatedConv,
        ...prev.filter((c) => c._id !== rawMessage.conversation),
      ];
    });

    return true;
  };

  const handleSendImageMessage = (publicId, clientMessageId) =>
    sendMediaMessage(
      emitImageMessage,
      publicId,
      clientMessageId,
      'Failed to send image message. Please try again.'
    );

  const handleSendVideoMessage = (publicId, clientMessageId) =>
    sendMediaMessage(
      emitVideoMessage,
      publicId,
      clientMessageId,
      'Failed to send video message. Please try again.'
    );

  const handleSendVoiceMessage = (publicId, clientMessageId) =>
    sendMediaMessage(
      emitVoiceMessage,
      publicId,
      clientMessageId,
      'Failed to send voice message. Please try again.'
    );

  const handleEditMessage = async (messageId, text) => {
    try {
      const response = await editMessage(messageId, text);
      const rawMessage = response?.data?.message;
      if (!rawMessage?._id) {
        return { success: false, error: 'Unable to update message.' };
      }

      const normalized = normalizeMessage(rawMessage, currentUserIdRef.current);
      setMessages((prev) => replaceMessageInList(prev, normalized));
      setConversations((prev) =>
        applyMessageMutationToConversations(prev, rawMessage)
      );
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error:
          error?.response?.data?.message ||
          'Failed to update message. Please try again.',
      };
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      const response = await deleteMessage(messageId);
      const rawMessage = response?.data?.message;
      if (!rawMessage?._id) {
        return { success: false, error: 'Unable to delete message.' };
      }

      const normalized = normalizeMessage(rawMessage, currentUserIdRef.current);
      setMessages((prev) => replaceMessageInList(prev, normalized));
      setConversations((prev) =>
        applyMessageMutationToConversations(prev, rawMessage)
      );
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error:
          error?.response?.data?.message ||
          'Failed to delete message. Please try again.',
      };
    }
  };

  const handleLogout = () => {
    disconnectSocket();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  const handleBack = () => {
    activeConversationIdRef.current = null;
    setSelectedConversationId(null);
    setSelectedUser(null);
    setMessages([]);
    setMessagesPagination(null);
    setMessagesError('');
    setSendError('');
    setIsLoadingMessages(false);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <ChatHeader
        username={currentUser?.username || ''}
        isLoadingUser={isLoadingUser}
        onLogout={handleLogout}
      />

      <main className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left panel: 70% desktop, remaining width on tablet, full-screen on mobile when selected */}
        <div
          className={`min-h-0 flex-col md:flex md:flex-1 lg:w-[70%] lg:flex-none ${
            selectedConversationId ? 'flex w-full' : 'hidden'
          }`}
        >
          <ActiveConversation
            conversationId={selectedConversationId}
            selectedUser={selectedUser}
            messages={messages}
            pagination={messagesPagination}
            isLoadingMessages={isLoadingMessages}
            messagesError={messagesError}
            sendError={sendError}
            onClearSendError={() => setSendError('')}
            quickStartUsers={quickStartUsers}
            onSelectUser={handleSelectUser}
            onSendMessage={handleSendMessage}
            onSendImageMessage={handleSendImageMessage}
            onSendVideoMessage={handleSendVideoMessage}
            onSendVoiceMessage={handleSendVoiceMessage}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onBack={handleBack}
          />
        </div>

        {/* Right panel: 30% desktop, 320px minimum on tablet, full-screen on mobile when no user selected */}
        <div
          className={`min-h-0 flex-col md:flex md:w-[320px] md:shrink-0 lg:w-[30%] lg:min-w-[300px] ${
            selectedConversationId ? 'hidden' : 'flex w-full'
          }`}
        >
          <DirectoryPanel
            users={users}
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            selectedUserId={selectedUser?._id || null}
            isLoading={isLoadingDirectory}
            error={directoryError}
            onSelectUser={handleSelectUser}
          />
        </div>
      </main>
    </div>
  );
}

export default ChatPage;
