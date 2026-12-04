import { describe, expect, it } from "vitest";
import {
  MAX_SOURCES,
  collectSources,
  sourceSite,
  stripCitationMarks,
  webSourcesSchema,
} from "./web-sources";

const url = (u: string, title?: string, providerMetadata?: unknown) => ({
  sourceType: "url",
  url: u,
  ...(title === undefined ? {} : { title }),
  providerMetadata,
});

describe("collectSources", () => {
  it("keeps web links in order without repeats", () => {
    const sources = collectSources([
      {
        sources: [
          url("https://traxxas.com/a", "  Slash   manual "),
          url("https://traxxas.com/a"),
        ],
      },
      { sources: [url("https://horizonhobby.com/b")] },
    ]);
    expect(sources).toEqual([
      { url: "https://traxxas.com/a", title: "Slash manual" },
      { url: "https://horizonhobby.com/b", title: null },
    ]);
  });

  it("drops links a click could run, and document sources", () => {
    const sources = collectSources([
      {
        sources: [
          url("javascript:alert(1)"),
          url("data:text/html,hi"),
          url("not a url"),
          { sourceType: "document", title: "x" },
          url("https://ok.example/"),
        ],
      },
    ]);
    expect(sources.map((s) => s.url)).toEqual(["https://ok.example/"]);
  });

  it("keeps only the pages the answer quoted when the provider says", () => {
    const sources = collectSources([
      {
        sources: [
          url("https://searched.example/", "Searched", {
            anthropic: { pageAge: null },
          }),
          url("https://quoted.example/", "Quoted", {
            anthropic: { citedText: "16T pinion" },
          }),
        ],
      },
    ]);
    expect(sources.map((s) => s.url)).toEqual(["https://quoted.example/"]);
  });

  it("reads Groq's search results from the raw response", () => {
    const body = {
      choices: [
        {
          message: {
            executed_tools: [
              {
                search_results: {
                  results: [{ url: "https://arrma-rc.com/k", title: "Kraton" }],
                },
              },
              { type: "visit" },
            ],
          },
        },
      ],
    };
    expect(collectSources([{ sources: [], response: { body } }])).toEqual([
      { url: "https://arrma-rc.com/k", title: "Kraton" },
    ]);
    expect(
      collectSources([{ sources: [], response: { body: "nonsense" } }]),
    ).toEqual([]);
  });

  it("caps the list and the titles", () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      url(`https://e.example/${String(i)}`, "t".repeat(400)),
    );
    const sources = collectSources([{ sources: many }]);
    expect(sources).toHaveLength(MAX_SOURCES);
    expect(webSourcesSchema.safeParse(sources).success).toBe(true);
  });
});

describe("stripCitationMarks", () => {
  it("removes marks a reader cannot use", () => {
    expect(stripCitationMarks("Use 30k oil 【2†L6-L10】.")).toBe(
      "Use 30k oil.",
    );
    expect(stripCitationMarks("Plain answer.")).toBe("Plain answer.");
  });
});

describe("sourceSite", () => {
  it("names the site", () => {
    expect(sourceSite("https://www.traxxas.com/x")).toBe("traxxas.com");
  });
});
