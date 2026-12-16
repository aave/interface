import { formatUnits } from 'ethers/lib/utils';
import { generateCoWExplorerLink } from 'src/components/transactions/Swap/helpers/cow';
import { NetworkConfig } from 'src/ui-config/networksConfig';

import {
  ActionName,
  hasAmountAndReserve,
  hasCollateralReserve,
  hasSrcOrDestToken,
  isCowSwapSubset,
  isSDKTransaction,
  isSwapTransaction,
  TransactionHistoryItemUnion,
  UserTransactionItem,
} from './types';
// Get action for sdk or cowswap transaction
export const getTransactionAction = (transaction: TransactionHistoryItemUnion): ActionName => {
  if (isSDKTransaction(transaction)) {
    switch (transaction.__typename) {
      case 'UserSupplyTransaction':
        return ActionName.UserSupplyTransaction;
      case 'UserWithdrawTransaction':
        return ActionName.UserWithdrawTransaction;
      case 'UserBorrowTransaction':
        return ActionName.UserBorrowTransaction;
      case 'UserRepayTransaction':
        return ActionName.UserRepayTransaction;
      case 'UserUsageAsCollateralTransaction':
        return ActionName.UserUsageAsCollateralTransaction;
      case 'UserLiquidationCallTransaction':
        return ActionName.UserLiquidationCallTransaction;
    }
  }
  // For non-SDK transactions action already uses ActionName
  return transaction.action;
};

// Get txHash for sdk or cowswap transaction
export const getTransactionTxHash = (
  transaction: TransactionHistoryItemUnion
): string | undefined => {
  if (isSDKTransaction(transaction)) {
    return transaction.txHash;
  }
  // for cowswap, there is no txHash, return undefined
  return undefined;
};

// Get id for sdk or cowswap transaction
export const getTransactionId = (transaction: TransactionHistoryItemUnion): string => {
  if (isSDKTransaction(transaction)) {
    // For sdk transactions, use the txHash as id
    if (
      transaction.__typename === 'UserSupplyTransaction' ||
      transaction.__typename === 'UserWithdrawTransaction' ||
      transaction.__typename === 'UserBorrowTransaction' ||
      transaction.__typename === 'UserRepayTransaction'
    ) {
      return [
        transaction.txHash,
        transaction.__typename,
        transaction.reserve.underlyingToken.address.toLowerCase(),
      ].join('-');
    }

    if (transaction.__typename === 'UserUsageAsCollateralTransaction') {
      return [
        transaction.txHash,
        transaction.__typename,
        transaction.reserve.underlyingToken.address.toLowerCase(),
        transaction.enabled ? 'enabled' : 'disabled',
      ].join('-');
    }

    if (transaction.__typename === 'UserLiquidationCallTransaction') {
      return [
        transaction.txHash,
        transaction.__typename,
        transaction.collateral.reserve.underlyingToken.address.toLowerCase(),
        transaction.debtRepaid.reserve.underlyingToken.address.toLowerCase(),
      ].join('-');
    }

    const sdkTransaction = transaction as UserTransactionItem;
    return `${sdkTransaction.txHash!}-${sdkTransaction.__typename!}`;
  }

  // For cowswap transactions, use the id field
  return transaction.id;
};

// Get explorer link for sdk or cowswap transaction
export const getExplorerLink = (
  transaction: TransactionHistoryItemUnion,
  currentNetworkConfig: NetworkConfig
) => {
  if (isSwapTransaction(transaction) && currentNetworkConfig.wagmiChain.id) {
    if (isCowSwapSubset(transaction)) {
      if (transaction.viaBackend) return transaction.explorerUrl;
      return generateCoWExplorerLink(currentNetworkConfig.wagmiChain.id, transaction.orderId);
    }
    return currentNetworkConfig.explorerLinkBuilder({ tx: transaction.txHash });
  }

  const txHash = getTransactionTxHash(transaction);
  if (!txHash) {
    return undefined;
  }

  return currentNetworkConfig.explorerLinkBuilder({ tx: txHash });
};

export const unixTimestampToFormattedTime = ({ unixTimestamp }: { unixTimestamp: number }) => {
  const date = new Date(unixTimestamp);
  const hours24 = date.getHours();
  const hours12 = ((hours24 + 24 - 1) % 12) + 1; // Convert to 12-hour format
  const minutes = date.getMinutes();
  const amOrPm = hours24 < 12 ? 'AM' : 'PM';

  const formattedHours = String(hours12).padStart(2, '0');
  const formattedMinutes = String(minutes).padStart(2, '0');

  return `${formattedHours}:${formattedMinutes} ${amOrPm}`;
};

// Flattens the formatted transactions into CSV: the union of every row's keys becomes the header,
// and object-valued cells are JSON-encoded.
export const toCsv = (data: TransactionHistoryItemUnion[]) => {
  const headersSet = new Set<string>();
  data.forEach((transaction) => {
    Object.keys(transaction).forEach((key) => headersSet.add(key));
  });

  const headers: string[] = Array.from(headersSet);

  const rows = data.map((transaction) =>
    headers
      .map((header) => {
        const value = transaction[header as keyof TransactionHistoryItemUnion];
        return typeof value === 'object' ? JSON.stringify(value) : String(value);
      })
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n') + '\n';
};

export const downloadData = (fileName: string, content: string, mimeType: string) => {
  const file = new Blob([content], { type: mimeType });
  const downloadUrl = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
};

// Built once: constructing a DateTimeFormat costs far more than formatting with one, and grouping
// re-runs for every page that lands during an infinite scroll.
const groupDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

export interface HistoryRow {
  id: string;
  transaction: TransactionHistoryItemUnion;
  /** Supply, Borrow, Repay... rows emitted by this swap's settlement transaction. */
  legs: TransactionHistoryItemUnion[];
}

export interface TransactionDateGroup {
  date: string;
  /** Newest transaction in the group, for ordering the groups themselves. */
  latest: number;
  rows: HistoryRow[];
}

const NO_LEGS: TransactionHistoryItemUnion[] = [];

const settlementTxHashOf = (transaction: TransactionHistoryItemUnion) => {
  if (!isSwapTransaction(transaction)) return undefined;
  const hash = isCowSwapSubset(transaction) ? transaction.settlementTxHash : transaction.txHash;
  return hash ? hash.toLowerCase() : undefined;
};

const sdkTxHashOf = (transaction: TransactionHistoryItemUnion) =>
  isSDKTransaction(transaction) && 'txHash' in transaction && transaction.txHash
    ? transaction.txHash.toLowerCase()
    : undefined;

/**
 * Moves the SDK rows a swap's settlement emitted (an adapter's Supply, Borrow, Repay...) under
 * that swap, so a position swap reads as one row. Works on the whole loaded list: a page boundary
 * can split a swap from its legs, and they rejoin once the next page lands.
 */
export const foldSwapLegs = (transactions: TransactionHistoryItemUnion[]): HistoryRow[] => {
  const swapsPerHash = new Map<string, number>();
  transactions.forEach((transaction) => {
    const hash = settlementTxHashOf(transaction);
    if (hash) swapsPerHash.set(hash, (swapsPerHash.get(hash) ?? 0) + 1);
  });

  const legsByHash = new Map<string, TransactionHistoryItemUnion[]>();
  const parents: TransactionHistoryItemUnion[] = [];
  transactions.forEach((transaction) => {
    const hash = sdkTxHashOf(transaction);
    // Several swaps in one settlement can't tell their legs apart, so those stay standalone.
    if (hash && swapsPerHash.get(hash) === 1) {
      legsByHash.set(hash, [...(legsByHash.get(hash) ?? []), transaction]);
    } else {
      parents.push(transaction);
    }
  });

  return parents.map((transaction) => {
    const hash = settlementTxHashOf(transaction);
    const legs = (hash && legsByHash.get(hash)) || NO_LEGS;
    return { id: getTransactionId(transaction), transaction, legs };
  });
};

/**
 * Groups rows under their formatted day, newest day first. Ordering is done on the raw
 * timestamps rather than by re-parsing the formatted label: `new Date('18. September 2026')` is
 * `Invalid Date` in plenty of locales, which would silently collapse the comparator to a no-op.
 */
export const groupByDate = (rows: HistoryRow[]): TransactionDateGroup[] => {
  const groups = new Map<string, TransactionDateGroup>();

  rows.forEach((row) => {
    const timestamp = Date.parse(row.transaction.timestamp);
    const date = groupDateFormatter.format(new Date(timestamp));

    const group = groups.get(date);
    if (group) {
      group.latest = Math.max(group.latest, timestamp);
      group.rows.push(row);
    } else {
      groups.set(date, { date, latest: timestamp, rows: [row] });
    }
  });

  return Array.from(groups.values()).sort((a, b) => b.latest - a.latest);
};
interface FormatTransactionDataParams {
  rows: HistoryRow[];
  csv: boolean;
}

const quoteForCsv = (value: unknown) => `"${JSON.stringify(value).replace(/"/g, '""')}"`;

// What a swap's leg adds to its swap row: the timestamp and tx hash are the swap's own.
const stepOf = (leg: TransactionHistoryItemUnion) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, timestamp, txHash, ...step } = formatTransaction(leg, false);
  return Object.fromEntries(Object.entries(step).filter(([, value]) => value !== undefined));
};

// Format rows for CSV/JSON download: one entry per row, a swap's legs in its `steps`.
export const formatTransactionData = ({
  rows,
  csv,
}: FormatTransactionDataParams): TransactionHistoryItemUnion[] => {
  const formattedTransactions = rows.map(({ transaction, legs }) => {
    const formatted = formatTransaction(transaction, csv);
    if (legs.length > 0) {
      const steps = legs.map(stepOf);
      formatted.steps = csv ? quoteForCsv(steps) : steps;
    }
    return formatted;
  });
  return formattedTransactions.sort((a, b) => {
    return b.timestamp - a.timestamp;
  });
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const formatTransaction = (transaction: TransactionHistoryItemUnion, csv: boolean): any => {
  // Structure of the newTransaction object following the actual CSV/JSON order
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const newTransaction: any = {
    action: '',
    fromState: undefined,
    id: '',
    reserve: undefined,
    timestamp: 0,
    toState: undefined,
    txHash: undefined,
    amount: undefined,
    assetPriceUSD: undefined,
    // For CowSwap
    underlyingSrcToken: undefined,
    srcAToken: undefined,
    underlyingDestToken: undefined,
    destAToken: undefined,
    srcAmount: undefined,
    destAmount: undefined,
    status: undefined,
    orderIdorTxHash: undefined,
    chainId: undefined,
  };

  if (isSDKTransaction(transaction)) {
    newTransaction.id = transaction.txHash;
    newTransaction.txHash = transaction.txHash;
    newTransaction.timestamp = Math.floor(Date.parse(transaction.timestamp) / 1000);

    if (hasAmountAndReserve(transaction)) {
      const { amount, reserve } = transaction;

      switch (transaction.__typename) {
        case 'UserSupplyTransaction':
          newTransaction.action = 'Supply';
          break;
        case 'UserWithdrawTransaction':
          newTransaction.action = 'Withdraw';
          break;
        case 'UserBorrowTransaction':
          newTransaction.action = 'Borrow';
          break;
        case 'UserRepayTransaction':
          newTransaction.action = 'Repay';
          break;
      }

      try {
        if (amount.amount.raw && reserve.underlyingToken.decimals) {
          newTransaction.amount = formatUnits(amount.amount.raw, reserve.underlyingToken.decimals);
        } else if (amount.amount.value) {
          newTransaction.amount = amount.amount.value;
        }
      } catch (error) {
        console.warn('Error formatting SDK amount:', error);
        newTransaction.amount = amount.amount.value || amount.amount.raw;
      }

      newTransaction.assetPriceUSD = reserve.usdExchangeRate;

      const reserveInfo = {
        name: reserve.underlyingToken.name,
        symbol: reserve.underlyingToken.symbol,
        decimals: reserve.underlyingToken.decimals,
        underlyingAsset: reserve.underlyingToken.address,
      };

      if (csv) {
        newTransaction.reserve = `"${JSON.stringify(reserveInfo).replace(/"/g, '""')}"`;
      } else {
        newTransaction.reserve = reserveInfo;
      }

      delete newTransaction.underlyingSrcToken;
      delete newTransaction.srcAToken;
      delete newTransaction.underlyingDestToken;
      delete newTransaction.destAToken;
      delete newTransaction.srcAmount;
      delete newTransaction.destAmount;
      delete newTransaction.status;
      delete newTransaction.orderId;
      delete newTransaction.chainId;
      delete newTransaction.fromState;
      delete newTransaction.toState;
    }

    // For UsageAsCollateral transactions
    else if (transaction.__typename === 'UserUsageAsCollateralTransaction') {
      const { enabled, reserve } = transaction;

      newTransaction.action = 'UsageAsCollateral';
      newTransaction.fromState = !enabled;
      newTransaction.toState = enabled;

      const reserveInfo = {
        name: reserve.underlyingToken.name,
        symbol: reserve.underlyingToken.symbol,
        underlyingAsset: reserve.underlyingToken.address,
      };

      if (csv) {
        newTransaction.reserve = `"${JSON.stringify(reserveInfo).replace(/"/g, '""')}"`;
      } else {
        newTransaction.reserve = reserveInfo;
      }

      delete newTransaction.amount;
      delete newTransaction.assetPriceUSD;
      delete newTransaction.underlyingSrcToken;
      delete newTransaction.srcAToken;
      delete newTransaction.underlyingDestToken;
      delete newTransaction.destAToken;
      delete newTransaction.srcAmount;
      delete newTransaction.destAmount;
      delete newTransaction.status;
      delete newTransaction.orderId;
      delete newTransaction.chainId;
    }

    // For LiquidationCall transactions
    else if (hasCollateralReserve(transaction)) {
      const { collateral, debtRepaid } = transaction;

      newTransaction.action = 'LiquidationCall';

      if (collateral.amount) {
        try {
          newTransaction.collateralAmount = formatUnits(
            collateral.amount.amount.raw || collateral.amount.amount.value,
            collateral.reserve.underlyingToken.decimals
          );
        } catch (error) {
          newTransaction.collateralAmount = collateral.amount.amount.value;
        }
        newTransaction.collateralAmountUSD = collateral.amount.usd;
      }

      if (debtRepaid.amount) {
        try {
          newTransaction.debtRepaidAmount = formatUnits(
            debtRepaid.amount.amount.raw || debtRepaid.amount.amount.value,
            debtRepaid.reserve.underlyingToken.decimals
          );
        } catch (error) {
          newTransaction.debtRepaidAmount = debtRepaid.amount.amount.value;
        }
        newTransaction.debtRepaidAmountUSD = debtRepaid.amount.usd;
      }

      const collateralReserveInfo = {
        name: collateral.reserve.underlyingToken.name,
        symbol: collateral.reserve.underlyingToken.symbol,
        underlyingAsset: collateral.reserve.underlyingToken.address,
      };
      const debtReserveInfo = {
        name: debtRepaid.reserve.underlyingToken.name,
        symbol: debtRepaid.reserve.underlyingToken.symbol,
        underlyingAsset: debtRepaid.reserve.underlyingToken.address,
      };

      if (csv) {
        newTransaction.collateralReserve = `"${JSON.stringify(collateralReserveInfo).replace(
          /"/g,
          '""'
        )}"`;
        newTransaction.debtReserve = `"${JSON.stringify(debtReserveInfo).replace(/"/g, '""')}"`;
      } else {
        newTransaction.collateralReserve = collateralReserveInfo;
        newTransaction.debtReserve = debtReserveInfo;
      }

      delete newTransaction.reserve;
      delete newTransaction.amount;
      delete newTransaction.assetPriceUSD;
      delete newTransaction.underlyingSrcToken;
      delete newTransaction.srcAToken;
      delete newTransaction.underlyingDestToken;
      delete newTransaction.destAToken;
      delete newTransaction.srcAmount;
      delete newTransaction.destAmount;
      delete newTransaction.status;
      delete newTransaction.orderId;
      delete newTransaction.chainId;
      delete newTransaction.fromState;
      delete newTransaction.toState;
    }
  }

  // For CowSwap transactions
  else if (isSwapTransaction(transaction) && hasSrcOrDestToken(transaction)) {
    const {
      underlyingSrcToken,
      underlyingDestToken,
      srcAmount,
      destAmount,
      status,
      chainId,
      action,
    } = transaction;

    newTransaction.action = ActionName[action];
    newTransaction.id = transaction.id;
    newTransaction.txHash = isCowSwapSubset(transaction)
      ? transaction.settlementTxHash
      : transaction.txHash;
    newTransaction.timestamp = Math.floor(Date.parse(transaction.timestamp) / 1000);
    newTransaction.status = status;
    newTransaction.orderIdorTxHash = isCowSwapSubset(transaction)
      ? transaction.orderId
      : transaction.txHash;
    newTransaction.chainId = chainId;

    try {
      newTransaction.srcAmount = formatUnits(srcAmount, underlyingSrcToken.decimals);
      newTransaction.destAmount = formatUnits(destAmount, underlyingDestToken.decimals);
    } catch (error) {
      console.warn('Error formatting CowSwap amounts:', error);
      newTransaction.srcAmount = srcAmount;
      newTransaction.destAmount = destAmount;
    }

    const srcTokenInfo = {
      underlyingSrcAsset: underlyingSrcToken.underlyingAsset,
      name: underlyingSrcToken.name,
      symbol: underlyingSrcToken.symbol,
      decimals: underlyingSrcToken.decimals,
    };
    const destTokenInfo = {
      underlyingDestAsset: underlyingDestToken.underlyingAsset,
      name: underlyingDestToken.name,
      symbol: underlyingDestToken.symbol,
      decimals: underlyingDestToken.decimals,
    };

    if (csv) {
      newTransaction.underlyingSrcToken = `"${JSON.stringify(srcTokenInfo).replace(/"/g, '""')}"`;
      newTransaction.underlyingDestToken = `"${JSON.stringify(destTokenInfo).replace(/"/g, '""')}"`;
    } else {
      newTransaction.underlyingSrcToken = srcTokenInfo;
      newTransaction.underlyingDestToken = destTokenInfo;
    }

    newTransaction.srcAToken = !!transaction.srcAToken;
    newTransaction.destAToken = !!transaction.destAToken;

    delete newTransaction.reserve;
    delete newTransaction.amount;
    delete newTransaction.assetPriceUSD;
    delete newTransaction.fromState;
    delete newTransaction.toState;
  }

  return newTransaction;
};
