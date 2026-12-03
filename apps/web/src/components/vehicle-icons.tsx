import type { ComponentType, SVGProps } from "react";

export interface VehicleIconProps extends Omit<
  SVGProps<SVGSVGElement>,
  "stroke"
> {
  /** Stroke width, matching the prop Tabler icons use. */
  stroke?: number;
}

/** Any icon that can stand for a kind of vehicle: ours or a Tabler one. */
export type VehicleIcon = ComponentType<VehicleIconProps>;

function IconBase({ stroke = 2, children, ...props }: VehicleIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

/*
 * Drawn for RC Fleets in the same 24px, 2px-stroke style as Tabler Icons,
 * because the stock car and truck icons read as a hatchback and a delivery
 * van. These are generic shapes, not any particular model.
 */

/** A low coupe with a rear wing, for on-road and race cars. */
export function IconSportsCar(props: VehicleIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="6.75" cy="16" r="2.25" />
      <circle cx="17.25" cy="16" r="2.25" />
      <path d="M9.5 16h5" />
      <path d="M4 16H2.5v-2.25l.75-1.5 5.5-.75 3-2.5h3.25l4 2.75 2.75.75.75 1.5V16H20" />
      <path d="M1.75 9.5H5M3.5 9.5v2.5" />
    </IconBase>
  );
}

/** A long-bed truck on oversized wheels with a rear wing, for bashers. */
export function IconBasher(props: VehicleIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="6.5" cy="16" r="3.25" />
      <circle cx="17.5" cy="16" r="3.25" />
      <path d="M10.5 16h3" />
      <path d="M2.5 12V9.5h8.5l1.75-3.25h3.25l2.25 3.25 3.25 1V12" />
      <path d="M1.75 5.75h3.5M3.5 5.75V9.5" />
    </IconBase>
  );
}
