import { TextWithTooltipProps } from 'src/components/TextWithTooltip';

export const tooltipLabelProps: Pick<
  TextWithTooltipProps,
  'iconSize' | 'iconMargin' | 'variant' | 'textColor'
> = {
  iconSize: 16,
  iconMargin: 1,
  variant: 'description',
  textColor: 'fg-3',
};
