import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";

export interface TourScreen {
  light: StaticImageData;
  dark: StaticImageData;
  title: string;
  body: string;
  alt: string;
}

/**
 * A phone drawn in CSS: a graphite body with a lit edge, side buttons, a
 * camera cut-out and a soft shadow underneath, so a flat screenshot reads as
 * a device.
 */
function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[19rem]">
      {/* Side buttons */}
      <span
        aria-hidden
        className="absolute top-28 -left-[3px] h-9 w-[3px] rounded-l bg-[#2a2c30]"
      />
      <span
        aria-hidden
        className="absolute top-40 -left-[3px] h-14 w-[3px] rounded-l bg-[#2a2c30]"
      />
      <span
        aria-hidden
        className="absolute top-36 -right-[3px] h-20 w-[3px] rounded-r bg-[#2a2c30]"
      />
      <div className="relative rounded-[2.9rem] bg-linear-to-b from-[#4a4d53] via-[#232529] to-[#101113] p-[0.6rem] shadow-[0_40px_70px_-25px_rgb(0_0_0/0.65),0_18px_30px_-18px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.25),inset_0_0_0_1px_rgb(255_255_255/0.06)]">
        <div className="relative overflow-hidden rounded-[2.35rem] bg-ink ring-1 ring-black">
          {children}
          {/* Camera cut-out */}
          <span
            aria-hidden
            className="absolute top-2 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full bg-black"
          />
          {/* A faint sheen across the glass */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-tr from-transparent via-transparent to-white/6"
          />
        </div>
      </div>
    </div>
  );
}

function Shot({ screen }: { screen: TourScreen }) {
  const shared = { alt: screen.alt, sizes: "19rem" } as const;
  return (
    <div>
      <Image
        src={screen.light}
        {...shared}
        className="h-auto w-full dark:hidden"
      />
      <Image
        src={screen.dark}
        {...shared}
        className="hidden h-auto w-full dark:block"
      />
    </div>
  );
}

/**
 * Real screenshots side by side, each with its caption above. Three across
 * on wide screens, one under another on phones.
 */
export function ScreenGrid({ screens }: { screens: TourScreen[] }) {
  return (
    <ul className="grid gap-14 md:grid-cols-3 md:gap-8">
      {screens.map((screen) => (
        <li key={screen.title} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-2xl leading-tight font-semibold tracking-wide uppercase">
              {screen.title}
            </h4>
            <p className="text-fg-muted">{screen.body}</p>
          </div>
          <PhoneFrame>
            <Shot screen={screen} />
          </PhoneFrame>
        </li>
      ))}
    </ul>
  );
}
