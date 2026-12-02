import type { Metadata } from "next";
import { RigForm } from "@/components/rig-form";

export const metadata: Metadata = { title: "Add rig" };

export default function NewRigPage() {
  return <RigForm />;
}
