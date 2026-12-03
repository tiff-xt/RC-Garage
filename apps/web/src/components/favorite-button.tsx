"use client";

import { cn } from "@rc-fleets/ui";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { garageService } from "@/lib/use-garage";

/**
 * The star on a rig. Starred rigs lead the garage. It is a toggle button,
 * so screen readers hear whether it is on.
 */
export function FavoriteButton({
  vehicleId,
  vehicleName,
  favorite,
  className,
}: {
  vehicleId: string;
  vehicleName: string;
  favorite: boolean;
  className?: string;
}) {
  const Star = favorite ? IconStarFilled : IconStar;
  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={`Favorite: ${vehicleName}`}
      title={favorite ? "Remove from favorites" : "Add to favorites"}
      onClick={() => {
        void garageService().setFavorite({ vehicleId, favorite: !favorite });
      }}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-raised",
        favorite ? "text-brand" : "text-fg-muted hover:text-fg",
        className,
      )}
    >
      <Star aria-hidden className="size-5" />
    </button>
  );
}
