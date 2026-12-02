import type { Metadata } from "next";
import { RigScreen } from "@/components/rig-screen";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Rig" };

export default async function RigPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RigScreen vehicleId={id} assistantEnabled={features.assistant} />;
}
