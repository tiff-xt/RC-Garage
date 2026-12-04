import { describe, expect, it } from "vitest";
import { redactReport, redactText } from "./redact";

describe("redactText", () => {
  it("hides AI keys from every provider", () => {
    const text =
      "sk-proj-abcdefghijklmnop sk-ant-api03-abcdefghijkl gsk_abcdefghijklmnop AIzaSyAbcdefghijklmnopqrstuv";
    expect(redactText(text)).toBe("[key] [key] [key] [key]");
  });

  it("hides tokens, passwords and emails", () => {
    expect(
      redactText(
        "Bearer abc.def-123456 for tiff@example.com password=hunter22 token: eyJhbGciOi.eyJzdWIiOi.sig",
      ),
    ).toBe("Bearer [token] for [email] password=[hidden] token: [hidden]");
  });

  it("hides private share links", () => {
    expect(redactText("https://www.rcfleets.com/shared/Ab3dEf9hIj")).toBe(
      "https://www.rcfleets.com/shared/[link]",
    );
  });

  it("leaves ordinary text alone", () => {
    expect(
      redactText("Cannot read properties of undefined (reading 'id')"),
    ).toBe("Cannot read properties of undefined (reading 'id')");
  });
});

describe("redactReport", () => {
  it("drops request details and the user, and redacts the rest", () => {
    const report = {
      message: "failed for sk-abcdefghijklmnopq",
      request: {
        url: "https://x/api",
        headers: { a: "b" },
        data: "{}",
        cookies: "c",
      },
      user: { email: "a@b.co" },
      exception: { values: [{ value: "tiff@example.com not found" }] },
      breadcrumbs: [{ message: "apiKey=xyz123" }],
    };
    expect(redactReport(report)).toEqual({
      message: "failed for [key]",
      request: { url: "https://x/api" },
      exception: { values: [{ value: "[email] not found" }] },
      breadcrumbs: [{ message: "apiKey=[hidden]" }],
    });
  });

  it("stops at a safe depth", () => {
    type Deep = { next?: Deep; text: string };
    let deep: Deep = { text: "x" };
    for (let i = 0; i < 50; i++) deep = { next: deep, text: "a@b.co" };
    expect(redactReport(deep).text).toBe("[email]");
  });
});
