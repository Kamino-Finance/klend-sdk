import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import Decimal from 'decimal.js';
import {
  getSetComputeUnitLimitInstructionDataDecoder,
  getSetComputeUnitPriceInstructionDataDecoder,
} from '@solana-program/compute-budget';
import { getComputeBudgetAndPriorityFeeIxs } from '../src/utils/instruction';

test('sizes the budget from a successful simulation and prices the adjusted limit', () => {
  const [limit, price] = getComputeBudgetAndPriorityFeeIxs({ err: null, unitsConsumed: 100_001n }, new Decimal(1000));
  assert.equal(getSetComputeUnitLimitInstructionDataDecoder().decode(limit.data!).units, 110_002);
  assert.equal(getSetComputeUnitPriceInstructionDataDecoder().decode(price.data!).microLamports, 9090n);
});

test('caps the margin at the transaction maximum and keeps explicit limits unchanged', () => {
  assert.deepEqual(
    getComputeBudgetAndPriorityFeeIxs({ err: null, unitsConsumed: 1_300_000n }),
    getComputeBudgetAndPriorityFeeIxs(1_400_000)
  );
  const instructions = getComputeBudgetAndPriorityFeeIxs(200_000);
  assert.equal(instructions.length, 1);
  assert.equal(getSetComputeUnitLimitInstructionDataDecoder().decode(instructions[0].data!).units, 200_000);
});

test('rejects failed or missing measurements instead of pricing partial execution', () => {
  assert.throws(
    () => getComputeBudgetAndPriorityFeeIxs({ err: 'BlockhashNotFound', unitsConsumed: 100n }),
    /simulation/
  );
  for (const unitsConsumed of [undefined, 0n, -1n, 1_400_001n]) {
    assert.throws(() => getComputeBudgetAndPriorityFeeIxs({ err: null, unitsConsumed }), /unitsConsumed/);
  }
});
