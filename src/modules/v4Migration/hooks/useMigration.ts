import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import type { TxStatus } from 'src/components/TransactionCard';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { wagmiConfig } from 'src/ui-config/wagmiConfig';
import { getBlock, waitForTransactionReceipt } from 'wagmi/actions';

import {
  migratePosition,
  MigratePositionRequest,
  migrationOpportunitiesKey,
  MigrationTypedData,
  transactionTrack,
} from './useMigrationApi';

/** What moves: an amount of one supply that backs no debt, or a share of a whole borrow position. */
export type MigrationPositionRequest =
  | {
      kind: 'earn';
      currency: string;
      /** In whole tokens. */
      amount: string;
      /**
       * Moves the whole supply instead of `amount`, with the interest it earns until the
       * transaction executes, so nothing is left behind on V3.
       */
      max?: boolean;
      useAsCollateral: boolean;
    }
  | {
      kind: 'borrow';
      /** Above 0 and up to 100, with at most two decimals. */
      percentage: number;
    };

export interface MigrationRequest {
  user: string;
  market: { address: string; chainId: number };
  spoke: string;
  position: MigrationPositionRequest;
}

/** What the chain says about the migration once it is mined. */
export interface MigrationReceipt {
  blockNumber: bigint;
  /** Unix seconds. Missing when the block could not be read. */
  timestamp?: number;
  /** What the sender paid for gas, in wei. */
  feeWei: bigint;
}

/**
 * `idle` and `signing` are before anything is sent: the user is still on the form, answering the
 * wallet's prompts. From `pending` on, the transaction is out and `txHash` names it.
 */
export type MigrationRun =
  | { status: 'idle'; error?: Error }
  | { status: 'signing' }
  | {
      status: Extract<TxStatus, 'pending' | 'success' | 'error'>;
      txHash: string;
      receipt?: MigrationReceipt;
      error?: Error;
    };

type SignedPlan = NonNullable<MigratePositionRequest['signed']>;

// Signatures, the Safe signature, then the transaction: three answers. Anything past that means
// the API keeps asking for the same thing.
const MAX_STEPS = 5;

// How long the app takes to re-render on the new chain after the wallet switches.
const NETWORK_SWITCH_SETTLE_MS = 1000;

/** The migration moves funds with a flash loan, and there is not enough to borrow right now. */
export class FlashLoanUnavailableError extends Error {
  constructor() {
    super('Not enough flash loan liquidity to migrate');
    this.name = 'FlashLoanUnavailableError';
  }
}

const USER_DENIED = /user (denied|rejected)|rejected the request|cancelled the transaction/i;

/** The document as `eth_signTypedData_v4` takes it: without GraphQL's extras or empty fields. */
const toSignable = ({ types, primaryType, domain, message }: MigrationTypedData) =>
  JSON.stringify({
    types,
    primaryType,
    domain: {
      // A Safe's domain carries neither name nor version.
      ...(domain.name === null ? {} : { name: domain.name }),
      ...(domain.version === null ? {} : { version: domain.version }),
      chainId: domain.chainId,
      verifyingContract: domain.verifyingContract,
    },
    message,
  });

/**
 * Runs a migration, earn or borrow, from start to finish: the API asks for signatures, then for the
 * signature of the Safe the migration runs in, then answers the transaction to send.
 */
export const useMigration = () => {
  const web3 = useWeb3Context();
  // The wallet helpers are bound to the chain the wallet was on when they were created, so after
  // a network switch the run has to pick up the ones from the next render.
  const latestWeb3 = useRef(web3);
  latestWeb3.current = web3;
  const queryClient = useQueryClient();
  const [run, setRun] = useState<MigrationRun>({ status: 'idle' });

  const migrate = useCallback(
    async (request: MigrationRequest) => {
      setRun({ status: 'signing' });
      let sentHash: string | undefined;

      const sign = async (typedData: MigrationTypedData) =>
        (await latestWeb3.current.signTxData(toSignable(typedData))) as unknown as string;

      try {
        if (latestWeb3.current.chainId !== request.market.chainId) {
          await latestWeb3.current.switchNetwork(request.market.chainId);
          await new Promise((resolve) => setTimeout(resolve, NETWORK_SWITCH_SETTLE_MS));
          if (latestWeb3.current.chainId !== request.market.chainId) {
            throw new Error('Wallet is on the wrong network');
          }
        }

        let signed: SignedPlan | undefined;

        for (let step = 0; step < MAX_STEPS; step++) {
          const plan = await migratePosition({
            user: request.user,
            market: {
              address: request.market.address,
              chainId: request.market.chainId,
            },
            spoke: request.spoke,
            position:
              request.position.kind === 'earn'
                ? {
                    earn: {
                      currency: request.position.currency,
                      ...(request.position.max
                        ? { max: true }
                        : { amount: request.position.amount }),
                      useAsCollateral: request.position.useAsCollateral,
                    },
                  }
                : { borrow: { percentage: String(request.position.percentage) } },
            signed,
          });

          switch (plan.__typename) {
            case 'MigrationSignaturesRequired': {
              const signatures: string[] = [];
              // One wallet prompt at a time, in the order the API listed them.
              for (const { typedData } of plan.signatures) signatures.push(await sign(typedData));
              signed = { plan: plan.plan, signatures };
              break;
            }

            case 'MigrationSafeSignatureRequired': {
              if (!signed) throw new Error('Migration asked for the Safe signature first');
              signed = { ...signed, safeSignature: await sign(plan.typedData) };
              break;
            }

            case 'TransactionRequest': {
              const { hash } = await latestWeb3.current.sendTx({
                from: plan.from,
                to: plan.to,
                data: plan.data,
                value: String(plan.value),
              });
              sentHash = hash;
              setRun({ status: 'pending', txHash: hash });

              const receipt = await waitForTransactionReceipt(wagmiConfig, {
                hash: hash as `0x${string}`,
                chainId: request.market.chainId,
              });
              if (receipt.status !== 'success') throw new Error('Migration transaction reverted');

              // Reported as soon as the transaction succeeds, before anything else can hold it up.
              // Not awaited: the migration is mined whatever the tracking call does.
              if (plan.trackingId) {
                transactionTrack({ trackingId: plan.trackingId, txHash: hash }).catch((error) =>
                  console.error('Migration tracking failed', error)
                );
              }

              // The date is a nicety: a failed block read must not turn a mined migration into
              // an error.
              const block = await getBlock(wagmiConfig, {
                blockNumber: receipt.blockNumber,
                chainId: request.market.chainId,
              }).catch(() => undefined);

              // The position is still shown by the outcome screen, so the list is only marked out
              // of date: the migrate page reads it again when the user gets back to it.
              queryClient.invalidateQueries({
                queryKey: migrationOpportunitiesKey,
                refetchType: 'none',
              });

              setRun({
                status: 'success',
                txHash: hash,
                receipt: {
                  blockNumber: receipt.blockNumber,
                  timestamp: block ? Number(block.timestamp) : undefined,
                  feeWei: receipt.gasUsed * receipt.effectiveGasPrice,
                },
              });
              return;
            }

            case 'MigrationFlashLoanUnavailable':
              throw new FlashLoanUnavailableError();
          }
        }

        throw new Error('Migration did not reach a transaction');
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error(String(cause));
        console.error('Migration failed', error);
        if (sentHash) {
          setRun({ status: 'error', txHash: sentHash, error });
        } else {
          // Nothing was sent: back to the form, silently when the user turned a prompt down.
          setRun({ status: 'idle', error: USER_DENIED.test(error.message) ? undefined : error });
        }
      }
    },
    [queryClient]
  );

  const reset = useCallback(() => setRun({ status: 'idle' }), []);

  return { run, migrate, reset };
};
