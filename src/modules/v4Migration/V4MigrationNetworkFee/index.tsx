import { DynamicCard } from 'src/components/DynamicCard';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { NoData } from 'src/components/primitives/NoData';

import { useMigrationNetworkFee } from '../hooks/useMigrationNetworkFee';
import { NETWORK_FEE_ESTIMATE } from '../utils/copy';

interface V4MigrationNetworkFeeProps {
  chainId: number;
  /** The gas the migration is estimated at, from `earnMigrationGas` or `borrowMigrationGas`. */
  gasUnits: number;
}

/** The estimated network fee, in USD, on both migration review steps. */
export const V4MigrationNetworkFee = ({ chainId, gasUnits }: V4MigrationNetworkFeeProps) => {
  const feeUsd = useMigrationNetworkFee(chainId, gasUnits);

  return (
    <DynamicCard>
      <DynamicCard.Inner>
        <DescriptionItem
          label={NETWORK_FEE_ESTIMATE.label}
          labelTooltip={NETWORK_FEE_ESTIMATE.tooltip}
          value={
            feeUsd === undefined ? (
              <NoData color="fg-4" />
            ) : (
              <FormattedNumber value={feeUsd} symbol="USD" variant="inherit" />
            )
          }
        />
      </DynamicCard.Inner>
    </DynamicCard>
  );
};
