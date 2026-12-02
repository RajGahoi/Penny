import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SheetImportCard } from "@/components/settings/sheet-import-card";
import { jsonResponse, renderWithQuery, stubFetch } from "./helpers";

function sheetFetch() {
  return stubFetch((input) => {
    if (String(input) === "/api/import/sheet") {
      return jsonResponse({ accounts: [], categories: [], members: [], tags: [] });
    }
    return jsonResponse({});
  });
}

function setClipboard(value: unknown) {
  Object.defineProperty(window.navigator, "clipboard", { configurable: true, value });
}

describe("SheetImportCard", () => {
  it("hides clipboard actions and points at the textarea when the API is unavailable", async () => {
    // This is the LAN-HTTP case: navigator.clipboard is not exposed outside a secure context.
    setClipboard(undefined);
    sheetFetch();
    renderWithQuery(<SheetImportCard />);

    expect(await screen.findByText("sheetImport.clipboardUnavailable")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "sheetImport.fromClipboard" })).toBeNull();
    expect(screen.queryByRole("button", { name: "sheetImport.copyHeader" })).toBeNull();
    // The manual paste path stays available.
    expect(screen.getByLabelText("sheetImport.pasteLabel")).toBeInTheDocument();
  });

  it("shows the clipboard buttons when the API exists", async () => {
    setClipboard({
      readText: async () => "",
      writeText: async () => undefined,
    });
    sheetFetch();
    renderWithQuery(<SheetImportCard />);

    expect(
      await screen.findByRole("button", { name: "sheetImport.fromClipboard" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("sheetImport.clipboardUnavailable")).toBeNull();
  });
});
