export type Token = {
  text: string
  startIndex: number // code unit index (inclusive) in the original string
  endIndex: number // code unit index (exclusive) in the original string
  category: 'word' | 'number' | 'whitespace' | 'punctuation' | 'emoji' | 'other'
}

// V8's Intl.Segmenter can exhibit severe allocation and runtime growth on
// large inputs. Use the linear regex tokenizer once input exceeds this size.
const MAX_INTL_SEGMENTER_INPUT_LENGTH = 64 * 1024

/** Normalize input to canonical Unicode form (NFC) */
const normalizeInputText = (s: string) => (s ? s.normalize('NFC') : s)

/**
 * Segment a string into tokens with Unicode-awareness.
 * Uses Intl.Segmenter when available for the most robust results; falls back to a Unicode-property-regex approach.
 *
 * @param sourceText The text to segment/tokenize
 * @param options.keepWhitespace Whether to include pure whitespace tokens in the output (default: true)
 * @param options.requestedLocale Locale hint for segmentation (default: 'en')
 * @param options.maxTokensLimit Safety limit to avoid runaway processing (default: 100000)
 */
export function segmentIntoTokens(
  sourceText: string,
  options?: { keepWhitespace?: boolean; requestedLocale?: string; maxTokensLimit?: number }
): Token[] {
  const { keepWhitespace = true, requestedLocale = 'en', maxTokensLimit = 100000 } = options || {}
  const text = normalizeInputText(sourceText || '')
  if (!text) return []

  // Preferred path for bounded inputs: Intl.Segmenter (word granularity)
  // handles many scripts and emoji sequences well. Large inputs use the
  // regex fallback below to avoid blocking the event loop.
  if (
    text.length <= MAX_INTL_SEGMENTER_INPUT_LENGTH &&
    typeof Intl !== 'undefined' &&
    (Intl as any).Segmenter
  ) {
    try {
      const segmenter = new (Intl as any).Segmenter(requestedLocale, { granularity: 'word' })
      const results: Token[] = []
      for (const segInfo of segmenter.segment(text)) {
        if (results.length >= maxTokensLimit) break
        const tokenText: string = segInfo.segment
        const tokenStart: number = segInfo.index
        const tokenEnd: number = tokenStart + tokenText.length

        // If the runtime exposes isWordLike, prefer it. Otherwise heuristics using Unicode properties.
        const isWordLike = segInfo.isWordLike ?? /[\p{L}\p{N}]/u.test(tokenText)

        if (!keepWhitespace && /^\s+$/.test(tokenText)) continue

        let category: Token['category'] = 'other'
        if (/^\s+$/u.test(tokenText)) category = 'whitespace'
        else if (/^\p{N}+$/u.test(tokenText)) category = 'number'
        else if (isWordLike) category = 'word'
        else if (/^\p{Extended_Pictographic}/u.test(tokenText) || /\p{Emoji}/u.test(tokenText)) category = 'emoji'
        else if (/^\p{P}+$|^\p{S}+$/u.test(tokenText)) category = 'punctuation'

        results.push({ text: tokenText, startIndex: tokenStart, endIndex: tokenEnd, category })
      }
      return results
    } catch (err) {
      // If Intl.Segmenter threw for any reason, fall back to regex approach.
    }
  }

  // Regex fallback using Unicode property escapes. Captures groups for types to infer category reliably.
  // Pattern groups:
  //  1 -> whitespace
  //  2 -> emoji / extended pictographic sequences (rough capture)
  //  3 -> numbers
  //  4 -> word-like sequences (letters + marks and common internal punctuation)
  //  5 -> punctuation or symbol runs
  const fallbackRegex = /(\s+)|(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)|(\p{N}+)|(\p{L}[\p{L}\p{M}'-]*)|([\p{P}\p{S}]+)/gu

  const tokens: Token[] = []
  let match: RegExpExecArray | null
  while ((match = fallbackRegex.exec(text)) !== null) {
    if (tokens.length >= maxTokensLimit) break
    const [matchedText, gWhitespace, gEmoji, gNumber, gWord, gPunct] = match
    const tokenStart = match.index
    const tokenEnd = tokenStart + matchedText.length

    if (!keepWhitespace && gWhitespace) continue

    let category: Token['category'] = 'other'
    if (gWhitespace) category = 'whitespace'
    else if (gEmoji) category = 'emoji'
    else if (gNumber) category = 'number'
    else if (gWord) category = 'word'
    else if (gPunct) category = 'punctuation'

    tokens.push({
      text: matchedText,
      startIndex: tokenStart,
      endIndex: tokenEnd,
      category,
    })
  }

  return tokens
}

/**
 * Heuristic: estimate token count close to OpenAI tokenizers (GPT-4/GPT-4o families).
 *
 * Strategy:
 *  - Base on Unicode-aware segmentation with whitespace excluded
 *  - Small additive boost for CJK characters (OpenAI BPE tends to yield a few more fragments)
 *  - Small reduction for long consecutive ASCII punctuation runs (BPE often merges some)
 *  - Tiny bump for very long ASCII words/numbers
 */
function estimateOpenAICount(
  sourceText: string,
  requestedLocale: string
): number {
  const text = normalizeInputText(sourceText || '')
  if (!text) return 0

  const tokens = segmentIntoTokens(text, { keepWhitespace: false, requestedLocale })

  let count = tokens.length

  // Count CJK Unified Ideographs (Chinese Han). We apply a light multiplier.
  const cjkMatch = text.match(/\p{Script=Han}/gu)
  const cjkChars = cjkMatch ? cjkMatch.length : 0
  // Empirically chosen factor to move closer to OpenAI counts; slightly lowered to reduce Chinese counts.
  const cjkBoost = Math.round(cjkChars * 0.06)
  count += cjkBoost

  // Code-like detection (higher punctuation density or fenced blocks)
  const punctuationTokens = tokens.filter(t => t.category === 'punctuation').length
  const wordTokens = tokens.filter(t => t.category === 'word' || t.category === 'number').length
  const containsFences = /```/.test(text)
  const isCodeLike = containsFences || (punctuationTokens / Math.max(1, tokens.length) >= 0.3)

  if (isCodeLike) {
    // For code, BPE often splits more than our segmenter predicts; boost slightly
    const codeBump = Math.round(punctuationTokens * 0.12 + wordTokens * 0.03)
    count += codeBump
  } else {
    // Reduce for long ASCII punctuation runs (much milder than before)
    let punctuationRun = 0
    for (let i = 0; i < tokens.length; i += 1) {
      const t = tokens[i]
      if (t.category === 'punctuation' && /^[\p{ASCII}]+$/u.test(t.text)) {
        punctuationRun += 1
      } else {
        if (punctuationRun >= 4) {
          count -= Math.floor(punctuationRun / 6)
        }
        punctuationRun = 0
      }
    }
    if (punctuationRun >= 4) {
      count -= Math.floor(punctuationRun / 6)
    }
  }

  // Slight bump for very long ASCII words/numbers which often split under BPE
  let longAsciiBump = 0
  for (const t of tokens) {
    if ((t.category === 'word' || t.category === 'number') && /^[\p{ASCII}]+$/u.test(t.text)) {
      const len = t.text.length
      if (len >= 9) longAsciiBump += Math.floor((len - 8) / 8)
    }
  }
  count += longAsciiBump

  return Math.max(0, count)
}

/**
 * Count tokens in a source string.
 * Default mode approximates OpenAI token counts; pass mode: 'segmenter' to use raw segmentation length.
 */
export const countTokens = (
  sourceText: string,
  options?: { keepWhitespace?: boolean; requestedLocale?: string; mode?: 'openai' | 'segmenter' }
) => {
  const requestedLocale = options?.requestedLocale ?? 'en'
  const mode = options?.mode ?? 'openai'
  if (mode === 'segmenter') {
    return segmentIntoTokens(sourceText, options).length
  }

  // In OpenAI mode we ignore keepWhitespace and use the heuristic estimator
  return estimateOpenAICount(sourceText, requestedLocale)
}

/**
 * Truncate a source string to a maximum number of tokens.
 * Returns the substring of the original text that ends at the end boundary of the last included token,
 * plus the number of tokens returned. This avoids splitting grapheme clusters or surrogate pairs.
 *
 * @param sourceText Text to truncate
 * @param tokenLimit Maximum number of tokens to keep
 * @param options Optional segmentation options passed to segmentIntoTokens
 */
export function truncateByTokenCount(
  sourceText: string,
  tokenLimit: number,
  options?: { keepWhitespace?: boolean; requestedLocale?: string; maxTokensLimit?: number; mode?: 'openai' | 'segmenter' }
) {
  // Truncation uses raw segmentation regardless of OpenAI estimation in order to preserve grapheme boundaries.
  const { maxTokensLimit, requestedLocale, keepWhitespace } = options || {}
  const tokenizerOptions = {
    keepWhitespace: keepWhitespace ?? true,
    requestedLocale: requestedLocale ?? 'en',
    maxTokensLimit: (maxTokensLimit ?? 100000) + 1,
  }
  const tokens = segmentIntoTokens(sourceText, tokenizerOptions)
  if (tokens.length <= tokenLimit) {
    return { truncatedText: sourceText, truncatedTokenCount: tokens.length }
  }

  const lastIncludedToken = tokens[tokenLimit - 1]
  const truncatedText = sourceText.slice(0, lastIncludedToken.endIndex)
  return { truncatedText, truncatedTokenCount: tokenLimit }
}
