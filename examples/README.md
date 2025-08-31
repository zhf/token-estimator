# Examples Directory

This directory contains example usage and test documents for the token-estimator library.

## Usage

After building the project (`npm run build`), you can test the library with any of the sample documents:

```bash
# Test with English text
node examples/usage.js < examples/sample-english.md

# Test with Chinese documentation
node examples/usage.js < examples/sample-chinese.md

# Test with code and technical content
node examples/usage.js < examples/sample-code.md

# Test with your own text file
node examples/usage.js < your-file.txt
```

You can also test with piped input:

```bash
echo "Hello world! This is a test." | node examples/usage.js
```

## Sample Files

- `sample-english.md` - Basic English text with various content types
- `sample-chinese.md` - Basic Chinese text with various content types
- `sample-code.md` - Code snippets and technical content

## What the Demo Shows

The `usage.js` script demonstrates:

1. **Basic token counting** - Total tokens in the input
2. **Token counting without whitespace** - Useful for content analysis
3. **First 20 tokens** - Shows actual tokens with categories and positions
4. **Token distribution by category** - Breakdown of word, number, punctuation, etc.
5. **Truncation examples** - How text is truncated at different token limits
6. **Sample truncation** - Shows the actual truncated text for 10 tokens

## Expected Output Categories

- `word` - Alphabetic characters and word-like sequences
- `number` - Numeric digits
- `whitespace` - Spaces, tabs, newlines
- `punctuation` - Punctuation marks and symbols
- `emoji` - Emoji characters and sequences
- `other` - Everything else