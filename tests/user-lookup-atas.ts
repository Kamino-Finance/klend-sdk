import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { getAddressDecoder, createNoopSigner, getProgramDerivedAddress, none } from '@solana/kit';
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import { TOKEN_2022_PROGRAM_ADDRESS, findAssociatedTokenPda } from '@solana-program/token-2022';
import { getExtendLookupTableInstructionDataDecoder } from '@solana-program/address-lookup-table';
import {
  DEFAULT_PUBLIC_KEY,
  KaminoMarket,
  PROGRAM_ID,
  deriveUserAccounts,
  getAssociatedTokenAddress,
  getUserLutAddressAndSetupIxs,
} from '../src/lib';

const key = (n: number) => getAddressDecoder().decode(new Uint8Array(32).fill(n));
const mint = key(1);
const cTokenMint = key(2);
const market = key(3);
const reserve = {
  address: key(4),
  mint,
  cTokenMint,
  farmCollateral: DEFAULT_PUBLIC_KEY,
  farmDebt: DEFAULT_PUBLIC_KEY,
};
const walletPda = async () => (await getProgramDerivedAddress({ programAddress: PROGRAM_ID, seeds: ['wallet'] }))[0];

it('derives Token-2022 reserve and additional accounts for a PDA without changing legacy defaults', async () => {
  const wallet = await walletPda();
  const klend = { market, programId: PROGRAM_ID, reservesInfo: [reserve] };
  const [expected] = await findAssociatedTokenPda({ mint, owner: wallet, tokenProgram: TOKEN_2022_PROGRAM_ADDRESS });
  const legacy = await getAssociatedTokenAddress(mint, wallet);
  const collateral = await getAssociatedTokenAddress(cTokenMint, wallet);
  const tokenProgramsByMint = new Map([[mint, TOKEN_2022_PROGRAM_ADDRESS]]);
  const params = { wallet, klend, tokenProgramsByMint };
  const addresses = await deriveUserAccounts(params);
  assert.ok(addresses.includes(expected));
  assert.ok(!addresses.includes(legacy));
  assert.ok(addresses.includes(collateral));
  assert.ok((await deriveUserAccounts({ wallet, klend })).includes(legacy));
  assert.equal((await deriveUserAccounts({ ...params, additionalMints: [mint] })).length, addresses.length);
  const extra = { wallet, additionalMints: [mint], tokenProgramsByMint };
  assert.deepEqual(await deriveUserAccounts(extra), [wallet, expected]);
});

it('extends the user lookup table with the reserve token program and SPL collateral account', async () => {
  const wallet = await walletPda();
  const state = {
    address: reserve.address,
    getLiquidityMint: () => mint,
    getCTokenMint: () => cTokenMint,
    state: reserve,
  };
  const kaminoMarket = {
    programId: PROGRAM_ID,
    getAddress: () => market,
    getUserMetadata: async () => [market, null],
    getRpc: () => ({ getSlot: () => ({ send: async () => 123n }) }),
    getExistingReserveByAddress: () => state,
    getReserveByAddress: () => state,
    getLiquidityTokenProgramByMint: () => TOKEN_2022_PROGRAM_ADDRESS,
  } as unknown as KaminoMarket;
  const [, [, [extend]]] = await getUserLutAddressAndSetupIxs(kaminoMarket, createNoopSigner(wallet), none(), true, [
    { coll: reserve.address, debt: reserve.address },
  ]);
  const { addresses } = getExtendLookupTableInstructionDataDecoder().decode(extend.data!);
  assert.ok(addresses.includes(await getAssociatedTokenAddress(mint, wallet, TOKEN_2022_PROGRAM_ADDRESS)));
  assert.ok(!addresses.includes(await getAssociatedTokenAddress(mint, wallet, TOKEN_PROGRAM_ADDRESS)));
  assert.ok(addresses.includes(await getAssociatedTokenAddress(cTokenMint, wallet, TOKEN_PROGRAM_ADDRESS)));
});

it('keeps the positional helper compatible with custom associated token programs', async () => {
  const owner = await walletPda();
  const programAddress = key(5);
  const [expected] = await findAssociatedTokenPda(
    { mint, owner, tokenProgram: TOKEN_2022_PROGRAM_ADDRESS },
    { programAddress }
  );
  assert.equal(await getAssociatedTokenAddress(mint, owner, TOKEN_2022_PROGRAM_ADDRESS, programAddress), expected);
});
