import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImportWorkbench } from "@/components/import/import-workbench";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

function workbenchFetch(
  parse: () => Response | Promise<Response> = () => jsonResponse({ rows: { total: 0, page: [] } }),
) {
  return stubFetch((input, init) => {
    const url = String(input);
    if (url.startsWith("/api/import/accounts")) return jsonResponse({ accounts: [] });
    if (url.startsWith("/api/import/sheet")) {
      return jsonResponse({ accounts: [], categories: [], members: [] });
    }
    if (url.startsWith("/api/import/batches")) return jsonResponse({ batches: [] });
    if (url.startsWith("/api/import/pending")) return jsonResponse({ files: [] });
    if (url.startsWith("/api/import/parse") && init?.method === "POST") return parse();
    return jsonResponse({});
  });
}

describe("ImportWorkbench", () => {
  it("offers file and paste sources without an account or a previous import", async () => {
    workbenchFetch();
    renderWithQuery(<ImportWorkbench />);

    expect(await screen.findByText("importV2.source.title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /importV2.source.paste/ })).toBeInTheDocument();
    expect(await screen.findByText("importV2.history.empty")).toBeInTheDocument();
  });

  it("sends pasted text to the parse endpoint from the paste tab", async () => {
    const user = userEvent.setup();
    const fetch = workbenchFetch(() => new Promise<Response>(() => {}));
    renderWithQuery(<ImportWorkbench />);

    await screen.findByText("importV2.source.title");
    await user.click(screen.getByRole("button", { name: /importV2.source.paste/ }));
    await user.type(
      screen.getByPlaceholderText("importV2.source.pastePlaceholder"),
      "date\tdescription\tamount\n2026-01-01\tCoffee\t12",
    );
    await user.click(screen.getByRole("button", { name: "importV2.source.continue" }));

    await vi.waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/import/parse",
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });

  it("has no serious or critical axe violations", async () => {
    workbenchFetch();
    const { container } = renderWithQuery(<ImportWorkbench />);
    await screen.findByText("importV2.source.title");

    await expectNoSeriousA11yViolations(container);
  });
});
