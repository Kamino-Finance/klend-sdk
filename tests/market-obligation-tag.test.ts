import { obligationTagMemcmpBytes } from '../src/utils/obligationTag';

describe('KaminoMarket obligation tag filters', () => {
  it.each([
    [0, '11111111'],
    [1, 'Ahg1opVcGX'],
    [256, '13CUsUpv9u'],
  ])('encodes tag %i as its eight-byte little-endian borsh value', (tag, expected) => {
    expect(obligationTagMemcmpBytes(tag)).toBe(expected);
  });

  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects invalid tag %s', (tag) => {
    expect(() => obligationTagMemcmpBytes(tag)).toThrow('non-negative safe integer');
  });
});
