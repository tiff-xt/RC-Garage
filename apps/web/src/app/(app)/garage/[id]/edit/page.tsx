import type { Metadata } from "next";
import { RigForm } from "@/components/rig-form";

export const metadata: Metadata = { title: "Edit rig" };

export default async function EditRigPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RigForm vehicleId={id} />;
}
