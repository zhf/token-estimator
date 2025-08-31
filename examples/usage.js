#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Import the token-estimator functions
const { segmentIntoTokens, countTokens, truncateByTokenCount } = require('../dist/index.js');

// Read from stdin
let input = '';
process.stdin.setEncoding('utf8');

process.stdin.on('data', (chunk) => {
  input += chunk;
});

process.stdin.on('end', () => {
  // Trim whitespace from input
  const text = input.trim();
  
  if (!text) {
    console.error('Error: No input text provided');
    process.exit(1);
  }

  console.log('=== Token Estimator Demo ===\n');
  
  // Basic token count
  console.log('1. Basic Token Count:');
  console.log(`   Total tokens: ${countTokens(text)}`);
  console.log('');
  
  // Token count without whitespace
  console.log('2. Token Count (excluding whitespace):');
  console.log(`   Total tokens: ${countTokens(text, { keepWhitespace: false })}`);
  console.log('');
  
  // Show first 20 tokens
  console.log('3. First 20 tokens:');
  const tokens = segmentIntoTokens(text);
  const displayTokens = tokens.slice(0, 20);
  displayTokens.forEach((token, index) => {
    const preview = token.text.length > 20 ? token.text.substring(0, 17) + '...' : token.text;
    console.log(`   ${index + 1}: "${preview}" (${token.category}) [${token.startIndex}-${token.endIndex}]`);
  });
  
  if (tokens.length > 20) {
    console.log(`   ... and ${tokens.length - 20} more tokens`);
  }
  console.log('');
  
  // Token distribution by category
  console.log('4. Token Distribution by Category:');
  const categoryCounts = {};
  tokens.forEach(token => {
    categoryCounts[token.category] = (categoryCounts[token.category] || 0) + 1;
  });
  
  Object.entries(categoryCounts).forEach(([category, count]) => {
    console.log(`   ${category}: ${count}`);
  });
  console.log('');
  
  // Truncation examples
  console.log('5. Truncation Examples:');
  const limits = [10, 50, 100];
  limits.forEach(limit => {
    const result = truncateByTokenCount(text, limit);
    console.log(`   ${limit} tokens: ${result.truncatedTokenCount} tokens, ${result.truncatedText.length} characters`);
  });
  console.log('');
  
  // Show truncated text for 10 tokens
  const truncated10 = truncateByTokenCount(text, 10);
  console.log('6. First 10 tokens (truncated text):');
  console.log(`   "${truncated10.truncatedText}"`);
  console.log('');
  
  console.log('=== End Demo ===');
});

// Handle errors
process.stdin.on('error', (err) => {
  console.error('Error reading input:', err);
  process.exit(1);
});