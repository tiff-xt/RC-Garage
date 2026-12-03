import type { Metadata } from "next";
import { GearScreen } from "@/components/gear-screen";

export const metadata: Metadata = { title: "Gear" };

export default function GearPage() {
  return <GearScreen />;
}
