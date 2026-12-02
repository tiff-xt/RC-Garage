import { Card, DisplayHeading } from "@rc-garage/ui";
import type { Metadata } from "next";
import { AddRigForm } from "@/components/add-rig-form";

export const metadata: Metadata = { title: "Add rig" };

export default function NewRigPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <DisplayHeading>Add rig</DisplayHeading>
      <Card>
        <AddRigForm />
      </Card>
    </div>
  );
}
