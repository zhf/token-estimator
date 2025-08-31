# Code and Technical Content

```javascript
function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

// Calculate first 10 Fibonacci numbers
for (let i = 0; i < 10; i++) {
  console.log(`F(${i}) = ${fibonacci(i)}`);
}
```

```python
def tokenize_text(text):
    """Tokenize input text into words and punctuation."""
    import re
    tokens = re.findall(r'\w+|[^\w\s]', text)
    return tokens

# Example usage
sample_text = "Hello, world! This is a test."
result = tokenize_text(sample_text)
print(result)  # ['Hello', ',', 'world', '!', 'This', 'is', 'a', 'test', '.']
```

## JSON Example
```json
{
  "name": "Token Estimator",
  "version": "1.0.0",
  "description": "A Unicode-aware token segmentation library",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "test": "jest"
  },
  "keywords": ["token", "segmentation", "unicode", "text"],
  "author": "",
  "license": "ISC"
}
```

## Regular Expressions
- Word boundaries: `\bword\b`
- Email pattern: `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}`
- URL pattern: `https?://[^\s]+`
- Numbers: `\d+\.?\d*`

## Command Line Usage
```bash
# Build the project
npm run build

# Test with sample file
node examples/usage.js < examples/sample-english.md

# Test with international text
node examples/usage.js < examples/sample-international.md
```

## File Paths and URLs
- Source: `./src/index.ts`
- Config: `./tsconfig.json`
- Docs: `https://example.com/docs`
- Repo: `https://github.com/user/token-estimator`

## Special Characters and Symbols
Mathematical: α β γ δ ε ζ η θ κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω
Arrows: ← → ↑ ↓ ↔ ↕
Geometric: ■ □ ● ○ ▲ △ ◆ ◇ ★ ☆
Currency: $ € £ ¥ ¤
Technical: © ® ™ § ¶ • † ‡ … – — ' ' " " 

End of technical content sample. 📝💻