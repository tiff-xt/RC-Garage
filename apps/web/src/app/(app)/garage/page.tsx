import type { Metadata } from "next";
import { GarageScreen } from "@/components/garage-screen";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Garage" };

export default function GaragePage() {
  return <GarageScreen assistantEnabled={features.assistant} />;
}
