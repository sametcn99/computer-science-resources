// Virtual rows read these column and gap values from their scroll container.
export const gridViewClasses =
  'grid-view [--columns:3] gap-[16px] max-1200:[--columns:2] max-700:[--columns:1] max-700:gap-[12px]'
export const resultsClasses =
  'results list-none grid gap-[16px] [&.list]:gap-[9px] [&.grid-view]:grid-cols-[repeat(var(--columns),minmax(0,1fr))]'
