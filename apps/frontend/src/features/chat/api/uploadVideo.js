import { requestVideoUploadSignature } from './chatApi.js';

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

/**
 * Validates a video file, requests a backend upload signature, and uploads
 * directly to Cloudinary via XMLHttpRequest with progress tracking.
 *
 * @param {File|Blob} file
 * @param {string} conversationId
 * @param {(percent: number) => void} [onProgress]
 * @param {{ signal?: AbortSignal }} [options]
 */
export const uploadVideo = async (
  file,
  conversationId,
  onProgress,
  options = {}
) => {
  if (!file) {
    throw new Error('Please select a video file.');
  }

  if (!ALLOWED_VIDEO_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Unsupported video format. Please choose an MP4, WebM, or MOV file.'
    );
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('Video file cannot be empty.');
  }

  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    throw new Error('Video size cannot exceed 50 MB.');
  }

  if (!conversationId) {
    throw new Error('No conversation selected.');
  }

  const signatureResponse = await requestVideoUploadSignature(conversationId);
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
    throw new Error('Invalid video upload signature received from server.');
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
      reject(new Error('Video upload was cancelled.'));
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
          mimeType: file.type,
          size: typeof parsed.bytes === 'number' ? parsed.bytes : file.size,
          duration:
            typeof parsed.duration === 'number' ? parsed.duration : undefined,
          width: typeof parsed.width === 'number' ? parsed.width : undefined,
          height: typeof parsed.height === 'number' ? parsed.height : undefined,
        });
        return;
      }

      const errorMessage =
        parsed?.error?.message || 'Failed to upload video. Please try again.';
      reject(new Error(errorMessage));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error occurred while uploading video.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error('Video upload was cancelled.'));
    };

    xhr.open('POST', uploadUrl);
    xhr.send(formData);
  });
};
