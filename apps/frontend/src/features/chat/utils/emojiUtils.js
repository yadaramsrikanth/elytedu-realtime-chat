/**
 * Inserts an emoji at the specified cursor/selection range in a text draft
 * and returns the updated text along with the new cursor position.
 *
 * @param {string} draft
 * @param {number} [selectionStart]
 * @param {number} [selectionEnd]
 * @param {string} [emoji]
 * @returns {{ nextDraft: string, nextCursor: number }}
 */
export const insertEmojiAtCursor = (
  draft = '',
  selectionStart,
  selectionEnd,
  emoji = ''
) => {
  const safeDraft = typeof draft === 'string' ? draft : '';
  const start =
    typeof selectionStart === 'number' && selectionStart >= 0
      ? Math.min(selectionStart, safeDraft.length)
      : safeDraft.length;
  const end =
    typeof selectionEnd === 'number' && selectionEnd >= start
      ? Math.min(selectionEnd, safeDraft.length)
      : start;

  const safeEmoji = typeof emoji === 'string' ? emoji : '';
  const nextDraft =
    safeDraft.slice(0, start) + safeEmoji + safeDraft.slice(end);
  const nextCursor = start + safeEmoji.length;

  return { nextDraft, nextCursor };
};
