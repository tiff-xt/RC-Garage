"use client";

import { Button } from "@rc-garage/ui";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { useTheme } from "next-themes";

/**
 * Switches between light and dark. Both icons are rendered and CSS picks one,
 * so the server and client markup match and nothing flickers on load.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      className="w-11 px-0"
      aria-label="Switch between light and dark theme"
      onClick={() => {
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }}
    >
      <IconSun aria-hidden className="hidden size-5 dark:block" />
      <IconMoon aria-hidden className="size-5 dark:hidden" />
    </Button>
  );
}
