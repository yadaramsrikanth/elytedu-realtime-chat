import { useEffect, useRef, useState } from 'react';
import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Image as ImageIcon,
  ImagePlus,
  Mic,
  Pencil,
  SendHorizontal,
  Smile,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';
import { insertEmojiAtCursor } from '../utils/emojiUtils';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  uploadImage,
} from '../utils/uploadImage';
import {
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_VIDEO_SIZE_BYTES,
  uploadVideo,
} from '../api/uploadVideo';
import {
  MAX_VOICE_SIZE_BYTES,
  selectSupportedVoiceMimeType,
  uploadVoice,
} from '../api/uploadVoice';

function BrandedEmptyIllustration() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-32 w-60 select-none">
      {/* Back incoming soft-lavender bubble */}
      <div className="absolute top-2 left-2 w-44 rounded-2xl rounded-bl-xs border border-border bg-surface p-3.5 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.06)]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-lavender ring-1 ring-primary/20" />
          <div className="h-2 w-20 rounded-full bg-slate-200" />
        </div>
        <div className="mt-2.5 h-2 w-32 rounded-full bg-slate-100" />
      </div>

      {/* Front overlapping indigo-violet outgoing bubble */}
      <div className="absolute right-2 bottom-2 w-44 rounded-2xl rounded-br-xs bg-gradient-to-br from-primary to-secondary p-3.5 shadow-[0_10px_24px_-6px_rgba(79,70,229,0.35)]">
        <div className="h-2 w-28 rounded-full bg-white/85" />
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="h-2 w-20 rounded-full bg-white/45" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
        </div>
      </div>
    </div>
  );
}

const formatFileSize = (bytes) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function MessageComposer({
  conversationId,
  recipientName,
  onSendMessage,
  onSendImageMessage,
  onSendVideoMessage,
  onSendVoiceMessage,
  sendError = '',
  onClearSendError,
}) {
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedMediaType, setSelectedMediaType] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadedAsset, setUploadedAsset] = useState(null);
  const [mediaError, setMediaError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const previewUrlRef = useRef('');
  const abortControllerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const isUnmountedRef = useRef(false);
  const emojiPickerContainerRef = useRef(null);
  const selectionRef = useRef({ start: 0, end: 0 });

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  const stopMicrophoneTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const clearRecordingTimer = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  // Revoke object URL, stop any active recording/tracks, and abort upload on unmount or conversation switch.
  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      clearRecordingTimer();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors during teardown.
        }
      }
      stopMicrophoneTracks();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const resetTextareaHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const clearSelectedMedia = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    }
    setSelectedFile(null);
    setSelectedMediaType(null);
    setPreviewUrl('');
    setUploadedAsset(null);
    setUploadProgress(0);
    setMediaError('');
    if (onClearSendError) {
      onClearSendError();
    }
  };

  const selectMediaFile = (file, mediaType) => {
    const isVideo = mediaType === 'video';
    const allowedTypes = isVideo ? ALLOWED_VIDEO_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
    const maxSize = isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES;

    if (!allowedTypes.has(file.type)) {
      setMediaError(
        isVideo
          ? 'Unsupported video format. Please choose an MP4, WebM, or MOV file.'
          : 'Unsupported image format. Please choose a JPEG, PNG, WebP, or GIF file.'
      );
      return;
    }

    if (file.size <= 0) {
      setMediaError(
        isVideo ? 'Video file cannot be empty.' : 'Image file cannot be empty.'
      );
      return;
    }

    if (file.size > maxSize) {
      setMediaError(
        isVideo
          ? 'Video size cannot exceed 50 MB.'
          : 'Image size cannot exceed 50 MB.'
      );
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setSelectedFile(file);
    setSelectedMediaType(mediaType);
    setPreviewUrl(nextUrl);
    setUploadedAsset(null);
    setUploadProgress(0);
    setMediaError('');
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    selectMediaFile(file, 'image');
  };

  const handleVideoFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    selectMediaFile(file, 'video');
  };

  const handleCancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const startRecording = async () => {
    if (isRecording || isUploading || isSending) {
      return;
    }

    setMediaError('');
    if (onClearSendError) {
      onClearSendError();
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMediaError('Voice recording is not supported in this browser.');
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (
        error?.name === 'NotAllowedError' ||
        error?.name === 'PermissionDeniedError'
      ) {
        setMediaError(
          'Microphone permission was denied. Please allow microphone access and try again.'
        );
      } else if (
        error?.name === 'NotFoundError' ||
        error?.name === 'DevicesNotFoundError'
      ) {
        setMediaError('No microphone was found on this device.');
      } else {
        setMediaError('Unable to access microphone. Please try again.');
      }
      return;
    }

    if (isUnmountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    mediaStreamRef.current = stream;
    recordingChunksRef.current = [];

    const chosenMime = selectSupportedVoiceMimeType();
    let recorder;
    try {
      recorder = new MediaRecorder(
        stream,
        chosenMime ? { mimeType: chosenMime.mimeType } : undefined
      );
    } catch {
      stopMicrophoneTracks();
      setMediaError('Voice recording is not supported in this browser.');
      return;
    }

    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordingChunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      clearRecordingTimer();
      stopMicrophoneTracks();
      if (!isUnmountedRef.current) {
        setIsRecording(false);
        setMediaError('An error occurred while recording audio.');
      }
    };

    recorder.onstop = () => {
      clearRecordingTimer();
      stopMicrophoneTracks();
      mediaRecorderRef.current = null;

      if (isUnmountedRef.current) {
        return;
      }

      setIsRecording(false);

      const chunks = recordingChunksRef.current;
      recordingChunksRef.current = [];
      const resolvedMime =
        chosenMime?.baseMime ||
        (recorder.mimeType ? recorder.mimeType.split(';')[0].trim() : '') ||
        'audio/webm';
      const ext = chosenMime?.ext || 'webm';
      const blob = new Blob(chunks, { type: resolvedMime });

      if (blob.size <= 0) {
        setMediaError('Recorded audio was empty. Please try again.');
        return;
      }

      if (blob.size > MAX_VOICE_SIZE_BYTES) {
        setMediaError('Voice recording cannot exceed 50 MB.');
        return;
      }

      const audioFile =
        typeof File === 'function'
          ? new File([blob], `voice-recording.${ext}`, { type: resolvedMime })
          : blob;

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }

      const nextUrl = URL.createObjectURL(audioFile);
      previewUrlRef.current = nextUrl;
      setSelectedFile(audioFile);
      setSelectedMediaType('voice');
      setPreviewUrl(nextUrl);
      setUploadedAsset(null);
      setUploadProgress(0);
      setMediaError('');
    };

    setRecordingSeconds(0);
    setIsRecording(true);
    clearRecordingTimer();
    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    recorder.start();
  };

  const stopRecording = () => {
    clearRecordingTimer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    } else {
      stopMicrophoneTracks();
      setIsRecording(false);
    }
  };

  useEffect(() => {
    if (!isEmojiPickerOpen) {
      return undefined;
    }

    const handlePointerDownOutside = (event) => {
      if (
        emojiPickerContainerRef.current &&
        !emojiPickerContainerRef.current.contains(event.target)
      ) {
        setIsEmojiPickerOpen(false);
      }
    };

    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        setIsEmojiPickerOpen(false);
        textareaRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('keydown', handleEscapeKey);

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isEmojiPickerOpen]);

  const syncSelectionFromTextarea = () => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    selectionRef.current = {
      start: el.selectionStart ?? el.value.length,
      end: el.selectionEnd ?? el.value.length,
    };
  };

  const handleToggleEmojiPicker = () => {
    syncSelectionFromTextarea();
    setIsEmojiPickerOpen((prev) => !prev);
  };

  const handleEmojiClick = (emojiData) => {
    const emoji = emojiData?.emoji;
    if (!emoji) {
      return;
    }

    setDraft((prevDraft) => {
      const { start, end } = selectionRef.current;
      const { nextDraft, nextCursor } = insertEmojiAtCursor(
        prevDraft,
        start,
        end,
        emoji
      );
      selectionRef.current = { start: nextCursor, end: nextCursor };

      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) {
          return;
        }
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
      });

      return nextDraft;
    });

    if (sendError && onClearSendError) {
      onClearSendError();
    }
    setIsEmojiPickerOpen(false);
  };

  const handleDraftChange = (event) => {
    setDraft(event.target.value);
    selectionRef.current = {
      start: event.target.selectionStart ?? event.target.value.length,
      end: event.target.selectionEnd ?? event.target.value.length,
    };
    if (sendError && onClearSendError) {
      onClearSendError();
    }
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    }
  };

  const submitMessage = async () => {
    if (isSending || isUploading) {
      return;
    }

    if (selectedFile) {
      const mediaType = selectedMediaType || 'image';
      let assetToPersist = uploadedAsset;

      if (!assetToPersist) {
        const controller = new AbortController();
        abortControllerRef.current = controller;
        setIsUploading(true);
        setUploadProgress(0);
        setMediaError('');
        if (onClearSendError) {
          onClearSendError();
        }

        try {
          const uploadFn =
            mediaType === 'voice'
              ? uploadVoice
              : mediaType === 'video'
              ? uploadVideo
              : uploadImage;
          const uploaded = await uploadFn(
            selectedFile,
            conversationId,
            (percent) => setUploadProgress(percent),
            { signal: controller.signal }
          );
          assetToPersist = {
            type: mediaType,
            publicId: uploaded.publicId,
            clientMessageId: crypto.randomUUID(),
          };
          setUploadedAsset(assetToPersist);
        } catch (error) {
          setMediaError(
            error?.message ||
              (mediaType === 'voice'
                ? 'Failed to upload voice message.'
                : mediaType === 'video'
                ? 'Failed to upload video.'
                : 'Failed to upload image.')
          );
          return;
        } finally {
          abortControllerRef.current = null;
          setIsUploading(false);
        }
      }

      const sendMediaHandler =
        mediaType === 'voice'
          ? onSendVoiceMessage
          : mediaType === 'video'
          ? onSendVideoMessage
          : onSendImageMessage;

      if (!sendMediaHandler) {
        return;
      }

      setIsSending(true);
      try {
        const sent = await sendMediaHandler(
          assetToPersist.publicId,
          assetToPersist.clientMessageId
        );
        if (sent) {
          clearSelectedMedia();
        }
      } finally {
        setIsSending(false);
      }
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }

    setIsSending(true);
    try {
      const sent = await onSendMessage(trimmed);
      if (sent) {
        setDraft('');
        resetTextareaHeight();
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  };

  const activeError = mediaError || sendError;
  const canSubmit =
    !isRecording && Boolean(selectedFile || draft.trim()) && !isSending && !isUploading;

  return (
    <div className="relative z-10 shrink-0 px-4 pt-2 pb-3 sm:px-8 sm:pb-4">
      <div className="mx-auto max-w-3xl space-y-2">
        {activeError && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-danger"
          >
            {activeError}
          </p>
        )}

        {previewUrl && selectedFile && (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5 shadow-2xs">
            {selectedMediaType === 'video' ? (
              <video
                src={previewUrl}
                controls
                muted
                className="h-14 w-20 shrink-0 rounded-lg border border-border bg-black object-cover"
              />
            ) : selectedMediaType === 'voice' ? (
              <audio
                src={previewUrl}
                controls
                className="h-10 w-44 shrink-0 sm:w-56"
              />
            ) : (
              <img
                src={previewUrl}
                alt={selectedFile.name}
                className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-ink">
                {selectedMediaType === 'voice'
                  ? selectedFile.name || 'Voice recording'
                  : selectedFile.name}
              </p>
              <p className="text-[11px] text-muted">
                {formatFileSize(selectedFile.size)}
              </p>

              {isUploading && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-lavender">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-primary">
                    {uploadProgress}%
                  </span>
                </div>
              )}
            </div>

            {isUploading ? (
              <button
                type="button"
                onClick={handleCancelUpload}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-danger"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={clearSelectedMedia}
                aria-label={
                  selectedMediaType === 'voice'
                    ? 'Discard voice recording'
                    : selectedMediaType === 'video'
                    ? 'Remove selected video'
                    : 'Remove selected image'
                }
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-background hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {isRecording && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-medium text-danger">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-danger" />
              Recording voice message... ({Math.floor(recordingSeconds / 60)}:
              {String(recordingSeconds % 60).padStart(2, '0')})
            </span>
            <button
              type="button"
              onClick={stopRecording}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-danger transition-colors hover:bg-red-50"
            >
              Stop
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="relative flex items-end gap-2 rounded-xl border border-border bg-surface px-3 py-2 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.05)] transition-all focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/10"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />

          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleVideoFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending || isUploading || isRecording}
            aria-label="Attach image"
            title="Attach image"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            disabled={isSending || isUploading || isRecording}
            aria-label="Attach video"
            title="Attach video"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Video className="h-4 w-4" aria-hidden="true" />
          </button>

          {isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              aria-label="Stop recording"
              title="Stop recording"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-danger transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              disabled={isSending || isUploading}
              aria-label="Record voice message"
              title="Record voice message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <div ref={emojiPickerContainerRef} className="relative shrink-0">
            {isEmojiPickerOpen && (
              <div
                role="dialog"
                aria-label="Emoji picker"
                className="fixed right-4 bottom-20 left-4 z-30 mx-auto max-w-[352px] overflow-hidden rounded-2xl border border-border bg-surface shadow-xl sm:absolute sm:right-auto sm:bottom-full sm:left-0 sm:mx-0 sm:mb-3 sm:w-[340px]"
              >
                <EmojiPicker
                  onEmojiClick={handleEmojiClick}
                  theme={Theme.LIGHT}
                  emojiStyle={EmojiStyle.NATIVE}
                  lazyLoadEmojis
                  width="100%"
                  height={360}
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleEmojiPicker}
              disabled={isSending || isUploading}
              aria-label="Toggle emoji picker"
              aria-expanded={isEmojiPickerOpen}
              title="Add emoji"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 ${
                isEmojiPickerOpen
                  ? 'bg-lavender text-primary'
                  : 'text-muted hover:bg-background hover:text-primary'
              }`}
            >
              <Smile className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={handleDraftChange}
            onClick={syncSelectionFromTextarea}
            onKeyUp={syncSelectionFromTextarea}
            onSelect={syncSelectionFromTextarea}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedFile
                ? selectedMediaType === 'voice'
                  ? 'Click send to upload voice message...'
                  : selectedMediaType === 'video'
                  ? 'Click send to upload video...'
                  : 'Click send to upload image...'
                : `Message ${recipientName}...`
            }
            aria-label={`Message ${recipientName}`}
            className="block max-h-32 flex-1 resize-none bg-transparent py-1 text-sm leading-relaxed text-ink placeholder:text-muted/70 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Send message"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.25)] transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <p className="hidden justify-end px-1 text-[11px] text-muted/80 sm:flex">
          Press <span className="mx-1 font-medium text-muted">Enter</span> to send
          · <span className="mx-1 font-medium text-muted">Shift + Enter</span> for
          new line
        </p>
      </div>
    </div>
  );
}

function DeliveryStatus({ status }) {
  if (status === 'read') {
    return (
      <>
        <CheckCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span className="sr-only">Read</span>
      </>
    );
  }

  if (status === 'delivered') {
    return (
      <>
        <CheckCheck className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
        <span className="sr-only">Delivered</span>
      </>
    );
  }

  return (
    <>
      <Check className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      <span className="sr-only">Sent</span>
    </>
  );
}

function ActiveConversation({
  conversationId,
  selectedUser,
  messages,
  isLoadingMessages = false,
  messagesError = '',
  sendError = '',
  onClearSendError,
  quickStartUsers = [],
  onSelectUser,
  onSendMessage,
  onSendImageMessage,
  onSendVideoMessage,
  onSendVoiceMessage,
  onEditMessage,
  onDeleteMessage,
  onBack,
}) {
  const messagesEndRef = useRef(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [isMutating, setIsMutating] = useState(false);
  const [mutationError, setMutationError] = useState('');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedUser?.id, selectedUser?._id, messages.length]);

  const startEditing = (msg) => {
    setConfirmDeleteId(null);
    setMutationError('');
    setEditingMessageId(msg.id);
    setEditDraft(msg.text || '');
  };

  const cancelEditing = () => {
    setEditingMessageId(null);
    setEditDraft('');
    setMutationError('');
  };

  const saveEdit = async (messageId) => {
    const trimmed = editDraft.trim();
    if (!trimmed || isMutating || !onEditMessage) {
      return;
    }

    setIsMutating(true);
    setMutationError('');
    try {
      const result = await onEditMessage(messageId, trimmed);
      if (result?.success) {
        setEditingMessageId(null);
        setEditDraft('');
      } else {
        setMutationError(result?.error || 'Failed to update message.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const confirmDelete = async (messageId) => {
    if (isMutating || !onDeleteMessage) {
      return;
    }

    setIsMutating(true);
    setMutationError('');
    try {
      const result = await onDeleteMessage(messageId);
      if (result?.success) {
        setConfirmDeleteId(null);
      } else {
        setMutationError(result?.error || 'Failed to delete message.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const canvasOverlay = (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(79,70,229,0.06),transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(79,70,229,0.09)_1px,transparent_1px)] [background-size:22px_22px] opacity-35"
      />
    </>
  );

  if (!selectedUser) {
    return (
      <section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-workspace px-6 text-center">
        {canvasOverlay}

        <div className="relative z-10 max-w-md space-y-5">
          <BrandedEmptyIllustration />

          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">
              Your conversations start here
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Good conversations begin with a simple hello. Pick someone and
              start connecting.
            </p>
          </div>

          {quickStartUsers.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {quickStartUsers.map((user) => {
                const userId = user._id || user.id;
                const label = user.displayName || user.username;
                return (
                  <button
                    key={userId}
                    type="button"
                    onClick={() => onSelectUser(userId, user)}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1.5 pr-3.5 pl-1.5 text-xs font-medium text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-primary/40 hover:bg-lavender/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Avatar name={label} size="xs" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="relative flex h-full flex-1 flex-col overflow-hidden bg-workspace">
      {canvasOverlay}

      {/* Conversation Header */}
      <div className="relative z-10 flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to directory"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <Avatar
            name={selectedUser.displayName || selectedUser.username}
            size="sm"
            isOnline={selectedUser.isOnline}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">
                {selectedUser.displayName || selectedUser.username}
              </h2>
              <span className="hidden truncate text-xs text-muted sm:inline">
                @{selectedUser.username}
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              {selectedUser.isOnline ? (
                <>
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success" />
                  <span className="font-medium text-success">Online</span>
                </>
              ) : (
                <span>
                  {selectedUser.lastSeen
                    ? `Last seen ${new Date(selectedUser.lastSeen).toLocaleDateString([], { month: 'short', day: 'numeric' })}`
                    : 'Direct conversation'}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Message History */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        {isLoadingMessages ? (
          <div
            className="mx-auto flex max-w-3xl flex-col space-y-4 py-2"
            aria-label="Loading messages"
          >
            <div className="flex items-end gap-2">
              <span className="h-7 w-7 animate-pulse rounded-full bg-slate-200" />
              <div className="h-10 w-52 animate-pulse rounded-xl bg-white/80 ring-1 ring-border" />
            </div>
            <div className="flex justify-end">
              <div className="h-10 w-64 animate-pulse rounded-xl bg-primary/20" />
            </div>
            <div className="flex items-end gap-2">
              <span className="h-7 w-7 animate-pulse rounded-full bg-slate-200" />
              <div className="h-12 w-44 animate-pulse rounded-xl bg-white/80 ring-1 ring-border" />
            </div>
          </div>
        ) : messagesError ? (
          <div className="flex h-full items-center justify-center">
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-danger"
            >
              {messagesError}
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-muted shadow-2xs">
              No messages yet. Say hello to {selectedUser.displayName || selectedUser.username}.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col">
            <div className="mb-6 flex justify-center">
              <span className="rounded-full border border-border bg-surface px-3 py-0.5 text-[11px] font-medium text-muted shadow-2xs">
                Today
              </span>
            </div>

            {messages.map((msg, index) => {
              const isOutgoing = msg.sender === 'me';
              const prevMsg = messages[index - 1];
              const nextMsg = messages[index + 1];
              const isSameSenderAsPrev = prevMsg?.sender === msg.sender;
              const isLastInGroup = nextMsg?.sender !== msg.sender;
              const isEditing = editingMessageId === msg.id;
              const isConfirmingDelete = confirmDeleteId === msg.id;
              const canEdit = isOutgoing && !msg.isDeleted && msg.type === 'text';
              const canDelete = isOutgoing && !msg.isDeleted;

              return (
                <div
                  key={msg.id}
                  className={`group flex flex-col ${
                    isOutgoing ? 'items-end' : 'items-start'
                  } ${index === 0 ? '' : isSameSenderAsPrev ? 'mt-1' : 'mt-4'}`}
                >
                  <div
                    className={`flex max-w-[85%] items-end gap-2 sm:max-w-[70%] ${
                      isOutgoing ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Small avatar anchored to the bottom-left of incoming groups */}
                    {!isOutgoing && (
                      <div className="w-7 shrink-0">
                        {isLastInGroup && (
                          <Avatar
                            name={
                              msg.senderInfo?.username ||
                              selectedUser.displayName ||
                              selectedUser.username
                            }
                            size="xs"
                          />
                        )}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="w-72 sm:w-80 rounded-xl border border-primary/40 bg-surface p-2.5 shadow-sm">
                        <textarea
                          rows={2}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              saveEdit(msg.id);
                            } else if (e.key === 'Escape') {
                              cancelEditing();
                            }
                          }}
                          aria-label="Edit message"
                          className="block w-full resize-none rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                        />
                        {mutationError && (
                          <p role="alert" className="mt-1.5 text-[11px] font-medium text-danger">
                            {mutationError}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={isMutating}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-ink"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(msg.id)}
                            disabled={!editDraft.trim() || isMutating}
                            className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-50"
                          >
                            {isMutating ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`px-3.5 py-2.5 ${
                          isOutgoing
                            ? `bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.22)] ${
                                isLastInGroup
                                  ? 'rounded-xl rounded-br-xs'
                                  : 'rounded-xl'
                              }`
                            : `border border-border bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                                isLastInGroup
                                  ? 'rounded-xl rounded-bl-xs'
                                  : 'rounded-xl'
                              }`
                        }`}
                      >
                        {msg.type === 'image' && !msg.isDeleted ? (
                          msg.media?.url || msg.media?.signedUrl ? (
                            <img
                              src={msg.media.url || msg.media.signedUrl}
                              alt="Image attachment"
                              className="max-h-64 rounded-lg object-cover"
                            />
                          ) : msg.type === 'voice' && !msg.isDeleted ? (
                          msg.media?.signedUrl || msg.media?.url ? (
                            <audio
                              src={msg.media.signedUrl || msg.media.url}
                              controls
                              preload="metadata"
                              className="h-10 w-52 max-w-full sm:w-64"
                            />
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-lavender text-primary'
                                }`}
                              >
                                <Mic className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium">
                                  Voice message
                                </p>
                                {(msg.media?.format || msg.media?.size) && (
                                  <p
                                    className={`text-[11px] ${
                                      isOutgoing ? 'text-indigo-100' : 'text-muted'
                                    }`}
                                  >
                                    {[
                                      msg.media.format?.toUpperCase(),
                                      typeof msg.media.size === 'number'
                                        ? formatFileSize(msg.media.size)
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-lavender text-primary'
                                }`}
                              >
                                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium">
                                  Image attachment
                                </p>
                                {(msg.media?.format || msg.media?.size) && (
                                  <p
                                    className={`text-[11px] ${
                                      isOutgoing ? 'text-indigo-100' : 'text-muted'
                                    }`}
                                  >
                                    {[
                                      msg.media.format?.toUpperCase(),
                                      msg.media.width && msg.media.height
                                        ? `${msg.media.width}×${msg.media.height}`
                                        : null,
                                      typeof msg.media.size === 'number'
                                        ? formatFileSize(msg.media.size)
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : msg.type === 'video' && !msg.isDeleted ? (
                          msg.media?.signedUrl || msg.media?.url ? (
                            <video
                              src={msg.media.signedUrl || msg.media.url}
                              controls
                              preload="metadata"
                              className="max-h-72 w-full max-w-xs rounded-lg bg-black object-contain sm:max-w-sm"
                            />
                          ) : msg.type === 'voice' && !msg.isDeleted ? (
                          msg.media?.signedUrl || msg.media?.url ? (
                            <audio
                              src={msg.media.signedUrl || msg.media.url}
                              controls
                              preload="metadata"
                              className="h-10 w-52 max-w-full sm:w-64"
                            />
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-lavender text-primary'
                                }`}
                              >
                                <Mic className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium">
                                  Voice message
                                </p>
                                {(msg.media?.format || msg.media?.size) && (
                                  <p
                                    className={`text-[11px] ${
                                      isOutgoing ? 'text-indigo-100' : 'text-muted'
                                    }`}
                                  >
                                    {[
                                      msg.media.format?.toUpperCase(),
                                      typeof msg.media.size === 'number'
                                        ? formatFileSize(msg.media.size)
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-lavender text-primary'
                                }`}
                              >
                                <Video className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium">
                                  Video attachment
                                </p>
                                {(msg.media?.format || msg.media?.size) && (
                                  <p
                                    className={`text-[11px] ${
                                      isOutgoing ? 'text-indigo-100' : 'text-muted'
                                    }`}
                                  >
                                    {[
                                      msg.media.format?.toUpperCase(),
                                      typeof msg.media.size === 'number'
                                        ? formatFileSize(msg.media.size)
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : msg.type === 'voice' && !msg.isDeleted ? (
                          msg.media?.signedUrl || msg.media?.url ? (
                            <audio
                              src={msg.media.signedUrl || msg.media.url}
                              controls
                              preload="metadata"
                              className="h-10 w-52 max-w-full sm:w-64"
                            />
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-lavender text-primary'
                                }`}
                              >
                                <Mic className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium">
                                  Voice message
                                </p>
                                {(msg.media?.format || msg.media?.size) && (
                                  <p
                                    className={`text-[11px] ${
                                      isOutgoing ? 'text-indigo-100' : 'text-muted'
                                    }`}
                                  >
                                    {[
                                      msg.media.format?.toUpperCase(),
                                      typeof msg.media.size === 'number'
                                        ? formatFileSize(msg.media.size)
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                          <p
                            className={`whitespace-pre-wrap text-[14px] leading-relaxed break-words ${
                              msg.isDeleted ? 'italic opacity-75' : ''
                            }`}
                          >
                            {msg.text}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Sender actions (Edit for text, Delete for all types) */}
                    {isOutgoing && !isEditing && (canEdit || canDelete) && (
                      <div className="flex items-center gap-0.5 pb-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => startEditing(msg)}
                            aria-label="Edit message"
                            title="Edit message"
                            className="rounded-md p-1 text-muted transition-colors hover:bg-surface hover:text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMessageId(null);
                              setMutationError('');
                              setConfirmDeleteId(msg.id);
                            }}
                            aria-label="Delete message"
                            title="Delete message"
                            className="rounded-md p-1 text-muted transition-colors hover:bg-surface hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Hover-reveal timestamp for non-terminal messages in a group */}
                    {!isLastInGroup && !isEditing && (
                      <span className="pb-1 text-[10px] text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>

                  {/* Inline delete confirmation */}
                  {isConfirmingDelete && (
                    <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-xs">
                      <span className="text-muted">Delete this message?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setMutationError('');
                        }}
                        disabled={isMutating}
                        className="rounded px-2 py-0.5 font-medium text-muted hover:bg-background hover:text-ink"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmDelete(msg.id)}
                        disabled={isMutating}
                        className="rounded bg-danger px-2 py-0.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {isMutating ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  )}

                  {!isEditing && isConfirmingDelete && mutationError && (
                    <p role="alert" className="mt-1 text-[11px] font-medium text-danger">
                      {mutationError}
                    </p>
                  )}

                  {isLastInGroup && (
                    <div
                      className={`mt-1 flex items-center gap-1.5 text-[11px] text-muted ${
                        isOutgoing ? 'pr-0.5' : 'pl-9'
                      }`}
                    >
                      {msg.editedAt && !msg.isDeleted && (
                        <span className="text-[10px] text-muted/80">(edited)</span>
                      )}
                      <span>{msg.timestamp}</span>
                      {isOutgoing && <DeliveryStatus status={msg.status} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Keyed by conversationId / selectedUser so unsent drafts and previews reset on switch */}
      <MessageComposer
        key={conversationId || selectedUser._id || selectedUser.id}
        conversationId={conversationId}
        recipientName={selectedUser.displayName || selectedUser.username}
        onSendMessage={onSendMessage}
        onSendImageMessage={onSendImageMessage}
        onSendVideoMessage={onSendVideoMessage}
        onSendVoiceMessage={onSendVoiceMessage}
        sendError={sendError}
        onClearSendError={onClearSendError}
      />
    </section>
  );
}

export default ActiveConversation;
