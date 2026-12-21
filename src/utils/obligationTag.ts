import { Base58EncodedBytes, getBase58Decoder, getU64Encoder } from '@solana/kit';

const base58Decoder = getBase58Decoder();
const u64Encoder = getU64Encoder();

export function obligationTagMemcmpBytes(tag: number): Base58EncodedBytes {
  if (!Number.isSafeInteger(tag) || tag < 0) {
    throw new RangeError('Obligation tag must be a non-negative safe integer');
  }

  return base58Decoder.decode(u64Encoder.encode(BigInt(tag))) as Base58EncodedBytes;
}
