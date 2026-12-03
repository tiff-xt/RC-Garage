"use client";

import { cn } from "@rc-fleets/ui";
import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";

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

function Shot({
  screen,
  className,
  hidden,
}: {
  screen: TourScreen;
  className?: string;
  hidden?: boolean;
}) {
  const shared = {
    alt: hidden ? "" : screen.alt,
    sizes: "19rem",
    "aria-hidden": hidden ? true : undefined,
  } as const;
  return (
    <div className={className}>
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
 * Real screenshots, one at a time. On wide screens a phone stays put while
 * the captions scroll past, and the screen changes to match the caption in
 * the middle of the window. On small screens each caption simply sits above
 * its own screenshot.
 */
export function ScreenTour({ screens }: { screens: TourScreen[] }) {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    // A thin band across the middle of the window decides which step is on.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = steps.current.indexOf(entry.target as HTMLLIElement);
          if (index >= 0) setActive(index);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const step of steps.current) {
      if (step) observer.observe(step);
    }
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div className="grid gap-x-16 lg:grid-cols-2">
      <ol className="flex flex-col gap-14 lg:gap-0">
        {screens.map((screen, index) => (
          <li
            key={screen.title}
            ref={(element) => {
              steps.current[index] = element;
            }}
            className="flex flex-col gap-6 lg:min-h-[70vh] lg:justify-center"
          >
            <div
              className={cn(
                "flex flex-col gap-2 border-l-4 pl-5 transition-colors duration-300 motion-reduce:transition-none",
                // The red line marks the caption the phone is showing. Text
                // stays at full strength so it is readable before its turn.
                index === active ? "border-brand" : "border-line",
              )}
            >
              <h3 className="font-display text-3xl leading-tight font-semibold tracking-wide uppercase">
                {screen.title}
              </h3>
              <p className="max-w-md text-lg text-fg-muted">{screen.body}</p>
            </div>
            <div className="lg:hidden">
              <PhoneFrame>
                <Shot screen={screen} />
              </PhoneFrame>
            </div>
          </li>
        ))}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[max(5rem,calc(50vh-20rem))] py-6">
          <PhoneFrame>
            {screens.map((screen, index) => (
              <Shot
                key={screen.title}
                screen={screen}
                hidden={index !== active}
                className={cn(
                  "transition-opacity duration-500 motion-reduce:transition-none",
                  index > 0 && "absolute inset-0",
                  index === active ? "opacity-100" : "opacity-0",
                )}
              />
            ))}
          </PhoneFrame>
        </div>
      </div>
    </div>
  );
}
