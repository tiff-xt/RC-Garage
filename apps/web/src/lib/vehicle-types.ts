import {
  vehicleTypes,
  type EventType,
  type VehicleType,
} from "@rc-fleets/core";
import {
  IconCar4wd,
  IconDrone,
  IconHelicopter,
  IconFlag,
  IconHistory,
  IconNote,
  IconPackage,
  IconPlane,
  IconPlus,
  IconRadio,
  IconReplace,
  IconSpeedboat,
  IconTool,
  type Icon,
} from "@tabler/icons-react";
import {
  IconBasher,
  IconSportsCar,
  type VehicleIcon,
} from "@/components/vehicle-icons";

export const vehicleTypeLabels: Record<VehicleType, string> = {
  car: "Car",
  truck: "Truck",
  crawler: "Crawler",
  drone: "Drone",
  plane: "Plane",
  helicopter: "Helicopter",
  boat: "Boat",
  other: "Other",
};

export const vehicleTypeIcons: Record<VehicleType, VehicleIcon> = {
  car: IconSportsCar,
  truck: IconBasher,
  crawler: IconCar4wd,
  drone: IconDrone,
  plane: IconPlane,
  helicopter: IconHelicopter,
  boat: IconSpeedboat,
  other: IconRadio,
};

export const vehicleTypeOptions = vehicleTypes.map((value) => ({
  value,
  label: vehicleTypeLabels[value],
}));

export const eventTypeLabels: Record<EventType, string> = {
  created: "Added",
  part_installed: "Part installed",
  part_removed: "Part removed",
  spec_changed: "Spec changed",
  maintenance: "Maintenance",
  note: "Note",
  run: "Run",
  gear: "Gear",
};

export const eventTypeIcons: Record<EventType, Icon> = {
  created: IconPlus,
  part_installed: IconReplace,
  part_removed: IconReplace,
  spec_changed: IconHistory,
  maintenance: IconTool,
  note: IconNote,
  run: IconFlag,
  gear: IconPackage,
};
