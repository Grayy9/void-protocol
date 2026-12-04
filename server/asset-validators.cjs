function assetEntityTag({ size, mtimeMs, ctimeMs, dev, ino }) {
  // Numeric Stats values need no rounding; colons cannot occur in their encoding.
  return `W/"v1-${[size, mtimeMs, ctimeMs, dev, ino].join(':')}"`;
}

function matchesIfNoneMatch(header, currentTag) {
  if (typeof header !== 'string') return false;
  let cursor = 0;
  const skipWhitespace = () => {
    while (header[cursor] === ' ' || header[cursor] === '\t') cursor += 1;
  };
  skipWhitespace();
  if (header[cursor] === '*') {
    cursor += 1;
    skipWhitespace();
    return cursor === header.length;
  }

  const current = currentTag.startsWith('W/') ? currentTag.slice(2) : currentTag;
  let matched = false;
  while (cursor < header.length) {
    // HTTP lists allow empty members, including before and after valid tags.
    if (header[cursor] === ',') {
      cursor += 1;
      skipWhitespace();
      continue;
    }
    if (header.startsWith('W/', cursor)) cursor += 2;
    const start = cursor;
    if (header[cursor] !== '"') return false;
    cursor += 1;
    while (cursor < header.length && header[cursor] !== '"') {
      const character = header.charCodeAt(cursor);
      if (!(character === 0x21 || (character >= 0x23 && character <= 0x7e) ||
        (character >= 0x80 && character <= 0xff))) return false;
      cursor += 1;
    }
    if (cursor === header.length) return false;
    cursor += 1;
    if (header.slice(start, cursor) === current) matched = true;
    skipWhitespace();
    if (cursor < header.length && header[cursor] !== ',') return false;
  }
  // A matching member never excuses malformed syntax later in the field.
  return matched;
}

module.exports = { assetEntityTag, matchesIfNoneMatch };
