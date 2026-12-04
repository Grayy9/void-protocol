import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assetEntityTag, matchesIfNoneMatch } from '../server/asset-validators.cjs';

test('metadata validators are stable weak tags and retain every numeric field and subsecond changes', () => {
  const metadata = { size: 9, mtimeMs: 1000.125, ctimeMs: 2000.25, dev: 3, ino: 4 };
  const tag = assetEntityTag(metadata);
  assert.match(tag, /^W\/"v1-[!#-~]+"$/);
  assert.equal(assetEntityTag({ ...metadata }), tag);
  for (const field of Object.keys(metadata)) {
    assert.notEqual(assetEntityTag({ ...metadata, [field]: metadata[field] + 0.125 }), tag, field);
  }
  assert.notEqual(assetEntityTag({ ...metadata, size: 12, ino: 34 }),
    assetEntityTag({ ...metadata, size: 1, ino: 234 }));
});

test('If-None-Match compares complete valid fields using case-sensitive weak comparison', () => {
  const current = 'W/"Target"';
  for (const header of ['W/"Target"', '"Target"', '\t "Target" \t',
    '"other", W/"Target"', '"other,tag", "Target"', ', , "Target",,', '*', ' \t*\t ']) {
    assert.equal(matchesIfNoneMatch(header, current), true, header);
  }
  for (const header of [undefined, '', ' \t ', ', ,', '"target"', 'W/"TARGET"',
    '"prefix,Target,suffix"', '"other, W/Target"', '"Target', 'w/"Target"', 'junk',
    '"Target", junk', '"Target", "unclosed', '"Target"junk', '*, "Target"', '"Target", *',
    '"Target", w/"other"', '"Target"\n', '"Target", "bad\x7f"', '"Target", "bad\x01"']) {
    assert.equal(matchesIfNoneMatch(header, current), false, String(header));
  }
});

test('quoted commas, literal backslashes and obs-text follow the opaque-tag grammar', () => {
  for (const opaque of ['a,b', 'a\\b', 'a\\', '\x80\xff', '', '!#~']) {
    assert.equal(matchesIfNoneMatch(`"other", "${opaque}"`, `W/"${opaque}"`), true, opaque);
  }
  assert.equal(matchesIfNoneMatch('"prefix,Target,suffix"', 'W/"Target"'), false);
  assert.equal(matchesIfNoneMatch('"a\\"b"', 'W/"a\\"'), false);
  assert.equal(matchesIfNoneMatch('"has space"', 'W/"has space"'), false);
});
