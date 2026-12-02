import { Badge, Card, DisplayHeading, SectionHeading } from "@rc-garage/ui";
import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HistoryTimeline } from "@/components/history-timeline";
import { InstallPartForm } from "@/components/install-part-form";
import { formatDate } from "@/lib/format";
import { garage } from "@/lib/garage";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

export const dynamic = "force-dynamic";

interface RigPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: RigPageProps): Promise<Metadata> {
  const { id } = await params;
  const profile = await garage.getVehicleProfile(id);
  return { title: profile?.vehicle.name ?? "Rig not found" };
}

export default async function RigPage({ params }: RigPageProps) {
  const { id } = await params;
  const profile = await garage.getVehicleProfile(id);
  if (!profile) notFound();

  const { vehicle, components, history } = profile;
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const specs = Object.entries(vehicle.specs);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 self-start font-medium text-secondary hover:underline"
        >
          <IconArrowLeft aria-hidden className="size-5" />
          Garage
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <DisplayHeading>{vehicle.name}</DisplayHeading>
          <Badge className="gap-1.5">
            <TypeIcon aria-hidden className="size-4" />
            {vehicleTypeLabels[vehicle.type]}
          </Badge>
        </div>
        {vehicle.notes ? (
          <p className="max-w-prose text-fg-muted">{vehicle.notes}</p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <SectionHeading>Current parts</SectionHeading>
          {components.length === 0 ? (
            <p className="text-fg-muted">No parts logged yet.</p>
          ) : (
            <dl className="flex flex-col">
              {components.map((component) => (
                <div
                  key={component.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <dt className="text-sm font-semibold tracking-wide text-fg-muted uppercase">
                    {component.slot}
                  </dt>
                  <dd className="text-right">
                    <span className="font-semibold">{component.name}</span>
                    <span className="block text-sm text-fg-muted">
                      Since{" "}
                      <time dateTime={component.installedAt}>
                        {formatDate(component.installedAt)}
                      </time>
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionHeading>Specs</SectionHeading>
          {specs.length === 0 ? (
            <p className="text-fg-muted">No specs recorded yet.</p>
          ) : (
            <dl className="flex flex-col">
              {specs.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <dt className="text-sm font-semibold tracking-wide text-fg-muted uppercase">
                    {label}
                  </dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-5">
        <SectionHeading>Log a part install</SectionHeading>
        <InstallPartForm vehicleId={vehicle.id} />
      </Card>

      <Card className="flex flex-col gap-5">
        <SectionHeading>History</SectionHeading>
        <HistoryTimeline events={history} />
      </Card>
    </div>
  );
}
