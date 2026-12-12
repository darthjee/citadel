import { maskAddress, maskRecipients } from '../../src/mail/mask-address.js';

describe('maskAddress', () => {
  it('keeps the first character of the local part and the domain', () => {
    expect(maskAddress('user@example.com')).toBe('u***@example.com');
  });

  it('keeps the single character of a one-character local part', () => {
    expect(maskAddress('a@example.com')).toBe('a***@example.com');
  });

  it('splits at the last @ and keeps a dotted domain intact', () => {
    expect(maskAddress('user@mail.example.co.uk')).toBe('u***@mail.example.co.uk');
  });

  it('drops the display name', () => {
    expect(maskAddress('Jessica <jessica@example.com>')).toBe('j***@example.com');
  });

  it('takes the first character by code point', () => {
    expect(maskAddress('émile@x.com')).toBe('é***@x.com');
    expect(maskAddress('😀user@x.com')).toBe('😀***@x.com');
  });

  it.each(['user', 'not-an-address', '@example.com', 'user@', ''])(
    'returns the placeholder for malformed input %p without throwing',
    (input) => {
      expect(() => maskAddress(input)).not.toThrow();
      expect(maskAddress(input)).toBe('***');
    },
  );

  it('coerces a non-string input instead of throwing', () => {
    expect(maskAddress(undefined as unknown as string)).toBe('***');
    expect(maskAddress(42 as unknown as string)).toBe('***');
  });
});

describe('maskRecipients', () => {
  it('masks every recipient preserving order', () => {
    expect(maskRecipients('a@x.com, b@y.com')).toBe('a***@x.com, b***@y.com');
  });

  it('turns an empty part into the placeholder', () => {
    expect(maskRecipients('a@x.com, , b@y.com')).toBe('a***@x.com, ***, b***@y.com');
  });

  it('trims surrounding whitespace', () => {
    expect(maskRecipients('  a@x.com  ')).toBe('a***@x.com');
  });

  it('returns the placeholder for an empty list', () => {
    expect(maskRecipients('')).toBe('***');
  });

  it('does not leak a comma-containing quoted display name', () => {
    expect(maskRecipients('"Doe, Jane" <jane@x.com>')).toBe('***, j***@x.com');
  });
});
