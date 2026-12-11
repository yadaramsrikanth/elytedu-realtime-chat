import { requestImageUploadSignature } from '../api/chatApi.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_IMAGE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

/**
 * Validates an image file, requests a backend upload signature, and uploads
 * directly to Cloudinary via XMLHttpRequest with progress tracking.
 *
 * @param {File|Blob} file
 * @param {string} conversationId
 * @param {(percent: number) => void} [onProgress]
 * @param {{ signal?: AbortSignal }} [options]
 */
export const uploadImage = async (
  file,
  conversationId,
  onProgress,
  options = {}
) => {
  if (!file) {
    throw new Error('Please select an image file.');
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Unsupported image format. Please choose a JPEG, PNG, WebP, or GIF file.'
    );
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('Image file cannot be empty.');
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image size cannot exceed 50 MB.');
  }

  if (!conversationId) {
    throw new Error('No conversation selected.');
  }

  const signatureResponse = await requestImageUploadSignature(conversationId);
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

  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    cloudName
  )}/${encodeURIComponent(resourceType)}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);
  formData.append('public_id', publicId);
  if (deliveryType) {
    formData.append('type', deliveryType);
  }

  const { signal } = options;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Image upload was cancelled.'));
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
          resourceType: parsed.resource_type,
          format: parsed.format,
          mimeType: file.type,
          size: typeof parsed.bytes === 'number' ? parsed.bytes : file.size,
          width: parsed.width,
          height: parsed.height,
          secureUrl: parsed.secure_url,
        });
        return;
      }

      const errorMessage =
        parsed?.error?.message || 'Failed to upload image. Please try again.';
      reject(new Error(errorMessage));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error occurred while uploading image.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error('Image upload was cancelled.'));
    };

    xhr.open('POST', uploadUrl);
    xhr.send(formData);
  });
};
