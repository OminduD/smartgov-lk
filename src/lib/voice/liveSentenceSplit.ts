/**
 * Splits a short conversational Live reply into [firstSentence, remainingSentences?]
 * so the server can synthesize the first sentence immediately (~2x faster time-to-first-audio)
 * while the client preloads any remaining text in parallel during playback.
 */

const COMMON_ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|Prof|Rev|Hon|No|Rs|St|Dept|Gov|Sec|eg|ie|vs)\.$/i;

export interface LiveSpokenSplit {
  firstChunk: string;
  remainingChunk?: string;
}

export function splitLiveSpokenText(rawText: string): LiveSpokenSplit {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { firstChunk: '' };
  }

  const words = cleaned.split(' ');
  // Short single phrases (<= 11 words) synthesize fast as a single clip without splitting
  if (words.length <= 11) {
    return { firstChunk: cleaned };
  }

  // Look for the first natural sentence end (. ! ? ।) after at least 3 words
  const sentenceRegex = /[.!?।]+(?=\s+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(cleaned)) !== null) {
    const endIdx = match.index + match[0].length;
    const candidate = cleaned.slice(0, endIdx).trim();
    const rest = cleaned.slice(endIdx).trim();
    if (!rest) {
      return { firstChunk: cleaned };
    }

    const candidateWords = candidate.split(' ');
    if (candidateWords.length < 3) {
      continue;
    }
    if (COMMON_ABBREVIATIONS.test(candidate)) {
      continue;
    }
    // Avoid leaving a tiny 1-2 word orphan tail
    if (rest.split(' ').length <= 2) {
      return { firstChunk: cleaned };
    }
    return {
      firstChunk: candidate,
      remainingChunk: rest,
    };
  }

  // Fallback for a long unpunctuated clause (> 18 words): split at a comma/clause pause near words 7..14
  if (words.length > 18) {
    const clauseRegex = /[,;—–](?=\s+)/g;
    while ((match = clauseRegex.exec(cleaned)) !== null) {
      const endIdx = match.index + match[0].length;
      const candidate = cleaned.slice(0, endIdx).trim();
      const rest = cleaned.slice(endIdx).trim();
      const cw = candidate.split(' ').length;
      if (cw >= 6 && cw <= 15 && rest.split(' ').length >= 4) {
        return {
          firstChunk: candidate,
          remainingChunk: rest,
        };
      }
    }
  }

  return { firstChunk: cleaned };
}
