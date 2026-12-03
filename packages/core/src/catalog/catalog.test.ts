import { describe, expect, it } from "vitest";
import { vehicleTypes } from "../schemas";
import {
  brands,
  brandSuggestions,
  findPartKind,
  makeSuggestions,
  partKinds,
  popularBrands,
  partKindSuggestions,
  searchSuggestions,
  tidyBrand,
} from "./index";

const names = (list: { value: string }[]) => list.map((item) => item.value);
const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

describe("the catalog's data", () => {
  it("has no brand listed twice", () => {
    const seen = new Map<string, string>();
    for (const brand of brands) {
      const key = squash(brand.name);
      expect(seen.get(key), `${brand.name} is listed twice`).toBeUndefined();
      seen.set(key, brand.name);
    }
  });

  it("gives every brand something it makes", () => {
    for (const brand of brands) {
      expect(
        brand.makes.length + brand.parts.length,
        `${brand.name} makes nothing`,
      ).toBeGreaterThan(0);
    }
  });

  it("covers every kind of rig with makers and with part kinds", () => {
    for (const type of vehicleTypes) {
      if (type === "other") continue;
      expect(
        brands.filter((brand) => brand.makes.includes(type)).length,
        `makers of ${type}`,
      ).toBeGreaterThanOrEqual(10);
      expect(
        partKinds.filter((kind) => kind.types.includes(type)).length,
        `part kinds for ${type}`,
      ).toBeGreaterThanOrEqual(12);
    }
  });

  it("keeps part kinds lower case and within the stored length", () => {
    for (const kind of partKinds) {
      expect(kind.slot).toBe(kind.slot.toLowerCase());
      expect(kind.slot.length).toBeLessThanOrEqual(40);
    }
  });

  it("only calls a brand popular if it is in the list", () => {
    const known = new Set(brands.map((brand) => brand.name));
    for (const name of popularBrands) {
      expect(known.has(name), `${name} is not in the catalog`).toBe(true);
    }
  });

  it("includes the brands people named when asking for this", () => {
    for (const name of [
      "Castle Creations",
      "MAD Components",
      "Hobbywing",
      "Spektrum",
    ]) {
      expect(
        brands.some((brand) => brand.name === name),
        name,
      ).toBe(true);
    }
  });
});

describe("part kind suggestions", () => {
  it("offers parts that fit the rig", () => {
    const truck = names(partKindSuggestions("truck"));
    expect(truck.slice(0, 3)).toEqual(["ESC", "Motor", "Battery"]);
    expect(truck).toContain("Arms");
    expect(truck).toContain("Body");
    expect(truck).not.toContain("Main blades");
    expect(truck).not.toContain("Flight controller");

    expect(names(partKindSuggestions("drone"))).toContain("Flight controller");
    expect(names(partKindSuggestions("helicopter"))).toContain("Main blades");
    expect(names(partKindSuggestions("boat"))).toContain("Flex shaft");
  });

  it("offers everything, once each, for a rig of no listed kind", () => {
    const other = names(partKindSuggestions("other"));
    expect(other).toContain("Main blades");
    expect(other).toContain("Hull");
    expect(new Set(other).size).toBe(other.length);
  });

  it("recognises a kind by its other names", () => {
    expect(findPartKind("speed controller", "truck")?.slot).toBe("esc");
    expect(findPartKind("FC", "drone")?.slot).toBe("flight controller");
    expect(findPartKind("something else", "truck")).toBeUndefined();
  });
});

describe("brand suggestions", () => {
  it("puts brands that make the part for this rig first", () => {
    const truckEsc = names(brandSuggestions("truck", "esc"));
    // Well-known names lead, so the list opens on familiar ones.
    expect(truckEsc.slice(0, 5)).toEqual([
      "Castle Creations",
      "Hobbywing",
      "Spektrum",
      "Tekin",
      "Traxxas",
    ]);
    // A drone-only ESC maker still appears, but after the truck ones.
    expect(truckEsc.indexOf("Aikon")).toBeGreaterThan(
      truckEsc.indexOf("Tekin"),
    );

    const droneMotor = names(brandSuggestions("drone", "motor"));
    expect(droneMotor.slice(0, 6)).toContain("T-Motor");
    expect(droneMotor.slice(0, 30)).toContain("MAD Components");

    const truckArms = names(brandSuggestions("truck", "arms"));
    expect(truckArms.indexOf("RPM")).toBeLessThan(truckArms.indexOf("Savox"));
    const heliBlades = names(brandSuggestions("helicopter", "main blades"));
    expect(heliBlades.indexOf("Rail")).toBeLessThan(
      heliBlades.indexOf("Hobbywing"),
    );
    expect(heliBlades.slice(0, 15)).toContain("Rail");
  });

  it("still lists every brand, whatever the part", () => {
    expect(brandSuggestions("truck", "esc")).toHaveLength(brands.length);
    expect(brandSuggestions("truck", "a part nobody listed")).toHaveLength(
      brands.length,
    );
    expect(brandSuggestions("other")).toHaveLength(brands.length);
  });

  it("offers makers of this kind of rig first, for the Make field", () => {
    const crawlers = names(makeSuggestions("crawler"));
    expect(crawlers.indexOf("Axial")).toBeLessThan(crawlers.indexOf("E-flite"));
    expect(crawlers).not.toContain("Hobbywing");
    expect(names(makeSuggestions("plane"))[0]).toBe("E-flite");
    expect(crawlers.slice(0, 3)).toContain("Axial");
  });
});

describe("searching suggestions", () => {
  const all = brandSuggestions("truck", "esc");
  const search = (query: string) => names(searchSuggestions(all, query));

  it("finds a brand by the start of its name, ignoring case and spacing", () => {
    expect(search("hob")[0]).toBe("Hobbywing");
    expect(search("PRO LINE")[0]).toBe("Pro-Line");
    expect(search("castle")[0]).toBe("Castle Creations");
  });

  it("finds a brand by a nickname or a common misspelling", () => {
    expect(search("spectrum")[0]).toBe("Spektrum");
    expect(search("HW")[0]).toBe("Hobbywing");
    expect(search("mad")[0]).toBe("MAD Components");
    expect(search("team losi racing")[0]).toBe("TLR");
  });

  it("returns nothing for text that matches no brand", () => {
    expect(search("zzzz not a brand")).toEqual([]);
  });

  it("shows the start of the list when nothing is typed, up to the limit", () => {
    expect(searchSuggestions(all, "")).toHaveLength(8);
    expect(searchSuggestions(all, "  ", 3)).toHaveLength(3);
  });
});

describe("tidying a typed brand", () => {
  it("fixes the case and spacing of a known brand", () => {
    expect(tidyBrand("hobbywing")).toBe("Hobbywing");
    expect(tidyBrand(" pro line ")).toBe("Pro-Line");
    expect(tidyBrand("E FLITE")).toBe("E-flite");
  });

  it("leaves everything else as typed, including nicknames", () => {
    expect(tidyBrand("  My Garage Brand ")).toBe("My Garage Brand");
    expect(tidyBrand("Spectrum")).toBe("Spectrum");
    expect(tidyBrand("")).toBe("");
  });
});
