import { requestVoiceUploadSignature } from './chatApi.js';

export const ALLOWED_VOICE_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/wav',
  'audio/wave',
]);

export const MAX_VOICE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const VOICE_RECORDER_MIME_CANDIDATES = [
  { mimeType: 'audio/webm;codecs=opus', baseMime: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/webm', baseMime: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', baseMime: 'audio/ogg', ext: 'ogg' },
  { mimeType: 'audio/ogg', baseMime: 'audio/ogg', ext: 'ogg' },
  { mimeType: 'audio/mp4', baseMime: 'audio/mp4', ext: 'm4a' },
  { mimeType: 'audio/mpeg', baseMime: 'audio/mpeg', ext: 'mp3' },
  { mimeType: 'audio/wav', baseMime: 'audio/wav', ext: 'wav' },
];

export const normalizeAudioMimeType = (mimeType) =>
  typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';

/**
 * Selects the first MediaRecorder-supported audio MIME type from our
 * backend-compatible candidate list, or null if none are explicitly reported.
 * @param {(type: string) => boolean} [isTypeSupported]
 */
export const selectSupportedVoiceMimeType = (isTypeSupported) => {
  const checker =
    typeof isTypeSupported === 'function'
      ? isTypeSupported
      : typeof MediaRecorder !== 'undefined' &&
        typeof MediaRecorder.isTypeSupported === 'function'
      ? (type) => MediaRecorder.isTypeSupported(type)
      : null;

  if (!checker) {
    return null;
  }

  return (
    VOICE_RECORDER_MIME_CANDIDATES.find((candidate) =>
      checker(candidate.mimeType)
    ) || null
  );
};

/**
 * Validates an audio Blob/File, requests a backend voice upload signature,
 * and uploads directly to Cloudinary via XMLHttpRequest with progress tracking.
 *
 * @param {File|Blob} file
 * @param {string} conversationId
 * @param {(percent: number) => void} [onProgress]
 * @param {{ signal?: AbortSignal }} [options]
 */
export const uploadVoice = async (
  file,
  conversationId,
  onProgress,
  options = {}
) => {
  if (!file) {
    throw new Error('Please record or select a voice message.');
  }

  const normalizedMime = normalizeAudioMimeType(file.type);
  if (!ALLOWED_VOICE_MIME_TYPES.has(normalizedMime)) {
    throw new Error(
      'Unsupported audio format. Supported formats: WebM, OGG, MP3, M4A, MP4, and WAV.'
    );
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('Voice recording cannot be empty.');
  }

  if (file.size > MAX_VOICE_SIZE_BYTES) {
    throw new Error('Voice recording cannot exceed 50 MB.');
  }

  if (!conversationId) {
    throw new Error('No conversation selected.');
  }

  const signatureResponse = await requestVoiceUploadSignature(conversationId);
  const sigData = signatureResponse?.data;

  if (
    !sigData?.cloudName ||
    !sigData?.apiKey ||
    !sigData?.timestamp ||
    !sigData?.signature ||
    !sigData?.folder ||
    !sigData?.publicId ||
    !sigData?.resourceType
  ) {
    throw new Error('Invalid upload signature received from server.');
  }

  const {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    publicId,
    resourceType,
    type: deliveryType,
  } = sigData;

  if (resourceType !== 'video') {
    throw new Error('Invalid voice upload signature received from server.');
  }

  const resolvedDeliveryType = deliveryType || 'authenticated';
  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    cloudName
  )}/video/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);
  formData.append('public_id', publicId);
  formData.append('type', resolvedDeliveryType);

  const { signal } = options;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Voice upload was cancelled.'));
      return;
    }

    const xhr = new XMLHttpRequest();

    const cleanup = () => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      xhr.abort();
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (typeof onProgress === 'function' && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.min(
            100,
            Math.round((event.loaded / event.total) * 100)
          );
          onProgress(percent);
        }
      };
    }

    xhr.onload = () => {
      cleanup();

      let parsed;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed) {
        resolve({
          publicId: parsed.public_id,
          resourceType: parsed.resource_type || 'video',
          deliveryType: parsed.type || resolvedDeliveryType,
          format: parsed.format,
          mimeType: normalizedMime,
          size: typeof parsed.bytes === 'number' ? parsed.bytes : file.size,
          duration:
            typeof parsed.duration === 'number' ? parsed.duration : undefined,
          secureUrl: parsed.secure_url,
        });
        return;
      }

      const errorMessage =
        parsed?.error?.message ||
        'Failed to upload voice message. Please try again.';
      reject(new Error(errorMessage));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error occurred while uploading voice message.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error('Voice upload was cancelled.'));
    };

    xhr.open('POST', uploadUrl);
    xhr.send(formData);
  });
};
