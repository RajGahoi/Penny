import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LockForm } from "@/components/settings/lock-form";
import { expectNoSeriousA11yViolations, jsonResponse, stubFetch } from "./helpers";
import { render } from "@testing-library/react";

describe("LockForm", () => {
  it("renders one labelled password field with the submit disabled while empty", () => {
    render(<LockForm next="/home" />);

    const input = screen.getByLabelText("lock.label");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "lock.submit" })).toBeDisabled();
  });

  it("enables submit after typing and clears the field on a wrong secret", async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => jsonResponse({}, 401));
    render(<LockForm next="/home" />);

    const input = screen.getByLabelText("lock.label");
    await user.type(input, "not-the-secret");
    const submit = screen.getByRole("button", { name: "lock.submit" });
    expect(submit).toBeEnabled();

    await user.click(submit);

    expect(fetch).toHaveBeenCalledWith(
      "/api/lock/unlock",
      expect.objectContaining({ method: "POST" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("lock.wrong");
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "lock-error");
    expect(submit).toBeDisabled();

    await user.type(input, "another-try");
    expect(submit).toBeEnabled();
  });

  it("shows the wait message when the server rate limits the attempt", async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ retryAfter: 30 }, 429));
    render(<LockForm next="/home" />);

    await user.type(screen.getByLabelText("lock.label"), "secret");
    await user.click(screen.getByRole("button", { name: "lock.submit" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("lock.wait");
  });

  it("still explains a network failure instead of leaving the form spinning", async () => {
    const user = userEvent.setup();
    stubFetch(() => Promise.reject(new Error("offline")));
    render(<LockForm next="/home" />);

    await user.type(screen.getByLabelText("lock.label"), "secret");
    await user.click(screen.getByRole("button", { name: "lock.submit" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("lock.wrong");
    expect(screen.getByLabelText("lock.label")).toHaveValue("");
    expect(screen.getByRole("button", { name: "lock.submit" })).toBeDisabled();
  });

  it("submits from the keyboard with Enter", async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => jsonResponse({}, 401));
    render(<LockForm next="/home" />);

    await user.type(screen.getByLabelText("lock.label"), "secret{enter}");

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("offers the passkey button only when a passkey exists", () => {
    const { rerender } = render(<LockForm next="/home" />);
    expect(screen.queryByRole("button", { name: "lock.passkey" })).not.toBeInTheDocument();

    rerender(<LockForm next="/home" hasPasskey />);
    expect(screen.getByRole("button", { name: "lock.passkey" })).toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    const { container } = render(<LockForm next="/home" />);
    await expectNoSeriousA11yViolations(container);
  });
});
