import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RemoteAccessCard } from "@/components/settings/remote-access-card";
import type { RemoteAccessStatus } from "@/lib/remote-access";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const proxyStatus: RemoteAccessStatus = {
  mode: "proxy",
  host: "penny.tailnet.ts.net",
  lockEnabled: true,
  accessConfigured: true,
  teamDomain: null,
  aud: null,
  users: ["owner@example.com"],
  identity: "tailscale",
  source: "file",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

describe("RemoteAccessCard", () => {
  it("shows a Tailscale proxy configuration and saves the typed allowlist", async () => {
    const fetchMock = stubFetch((_input, init) =>
      jsonResponse(init?.method === "PUT" ? proxyStatus : proxyStatus),
    );
    renderWithQuery(<RemoteAccessCard />);

    expect(await screen.findByText("remoteAccess.title")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "remoteAccess.modeProxy" })).toBeInTheDocument();
    const users = screen.getByLabelText("remoteAccess.users");
    expect(users).toHaveValue("owner@example.com");

    await userEvent.clear(users);
    await userEvent.type(users, "Owner@Example.com, partner@example.com");
    await userEvent.click(screen.getByRole("button", { name: "remoteAccess.save" }));

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(put).toBeTruthy();
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      mode: "proxy",
      host: "penny.tailnet.ts.net",
      users: ["Owner@Example.com", "partner@example.com"],
    });
    expect(await screen.findByText("remoteAccess.saved")).toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    stubFetch(() => jsonResponse(proxyStatus));
    const { container } = renderWithQuery(<RemoteAccessCard />);
    await screen.findByText("remoteAccess.title");
    await expectNoSeriousA11yViolations(container);
  });
});
