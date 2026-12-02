/* oxlint-disable react/immutability -- test probes deliberately record values from inside a rendered component */
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { api, setAccessToken } from "../src/lib/api";
import { AuthProvider, useAuth } from "../src/lib/auth";
import { formatShortDate, fromDateString, todayString } from "../src/lib/dates";
import { Dashboard } from "../src/pages/Dashboard";
import { Foods } from "../src/pages/Foods";
import { Progress } from "../src/pages/Progress";
import { Privacy, Terms } from "../src/pages/Legal";
import { VerifyEmail } from "../src/pages/VerifyEmail";
import { Weight } from "../src/pages/Weight";
import { mockApi, renderApp } from "./helpers";

const today = todayString();

describe("calendar days are never shifted by timezone", () => {
  it("reads a day from an ISO timestamp as written", () => {
    // Midnight UTC is still the previous evening for anyone west of UTC.
    const d = fromDateString("2026-11-30T00:00:00.000Z");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 30]);
    expect(formatShortDate("2026-11-30T00:00:00.000Z")).toBe(formatShortDate("2026-11-30"));
  });
});

describe("signing out", () => {
  it("wipes cached data so the next person never sees the last person's diary", async () => {
    mockApi({ "POST /auth/refresh": () => ({ accessToken: "t" }), "POST /auth/logout": () => undefined });
    const probe: { client?: QueryClient; signOut?: () => Promise<void> } = {};
    function Probe() {
      probe.client = useQueryClient();
      probe.signOut = useAuth().logout;
      return null;
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>
    );
    await waitFor(() => expect(probe.client).toBeDefined());
    const client = probe.client!;
    client.setQueryData(["diary", "2026-11-30"], { entries: ["private"] });
    expect(client.getQueryData(["diary", "2026-11-30"])).toBeDefined();
    await act(async () => {
      await probe.signOut!();
    });
    expect(client.getQueryData(["diary", "2026-11-30"])).toBeUndefined();
  });

  it("returns to login (and drops cached data) when the session can't be renewed", async () => {
    mockApi({
      "POST /auth/refresh": () => ({ __status: 401, body: { error: "UNAUTHORIZED", message: "expired" } }),
      "GET /diary": () => ({ __status: 401, body: { error: "UNAUTHORIZED", message: "expired" } })
    });
    const probe: { client?: QueryClient; status: string } = { status: "" };
    function Probe() {
      probe.client = useQueryClient();
      probe.status = useAuth().status;
      return null;
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>
    );
    await waitFor(() => expect(probe.status).toBe("guest"));
    const client = probe.client!;
    client.setQueryData(["diary", "x"], { entries: [] });
    setAccessToken("stale");
    await expect(api.get("/diary")).rejects.toBeTruthy();
    expect(client.getQueryData(["diary", "x"])).toBeUndefined();
  });
});

describe("diary", () => {
  it("shows entries filed under Other, since they count toward the day's totals", async () => {
    mockApi({
      "GET /diary": () => ({
        date: today,
        goal: null,
        entries: [
          { id: "c1", kind: "FOOD", name: "Mystery snack", amount: 1, unit: "PIECE", calories: 120, proteinG: 1, carbG: 20, fatG: 3, meal: "CUSTOM", loggedAt: new Date().toISOString(), source: "AI_ESTIMATED" }
        ]
      }),
      "GET /users/me": () => ({ displayName: "A", unitPref: "METRIC" }),
      "GET /foods/recent": () => [],
      "GET /foods": () => []
    });
    renderApp(<Dashboard />);
    expect(await screen.findByText("Mystery snack")).toBeTruthy();
    expect(screen.getByText("Other")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add to Other" })).toBeNull();
  });
});

describe("weight page", () => {
  it("defaults to the local calendar day and refuses future dates", async () => {
    mockApi({ "GET /users/me": () => ({ unitPref: "METRIC" }), "GET /weights": () => [] });
    renderApp(<Weight />);
    const date = (await screen.findByLabelText("Date")) as HTMLInputElement;
    expect(date.value).toBe(today);
    expect(date.max).toBe(today);
  });
});

describe("progress page", () => {
  it("explains a backwards range instead of silently showing nothing", async () => {
    const calls = mockApi({ "GET /progress": () => ({ days: [] }) });
    renderApp(<Progress />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: today } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2020-01-01" } });
    expect(await screen.findByText("The start date must be before the end date.")).toBeTruthy();
    // The page must not ask the server for a range it will reject.
    const sent = calls.filter((c) => c.path === "/progress").length;
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c.path === "/progress").length).toBe(sent);
    expect(calls.some((c) => c.path === "/progress" && c.search.includes("to=2020-01-01"))).toBe(false);
  });
});

describe("foods page", () => {
  const mine = { id: "f1", name: "My granola", brand: null, servingSize: "50", servingUnit: "G", calories: "220", proteinG: "6", carbG: "30", fatG: "8", source: "USER", ownerId: "u1", verificationStatus: "UNVERIFIED" };
  const shared = { ...mine, id: "f2", name: "Shared rice", ownerId: null, source: "SYSTEM" };

  it("lets you edit and delete your own foods but not shared ones", async () => {
    const calls = mockApi({ "GET /foods": () => [mine, shared], "PUT /foods/:id": () => ({ ...mine, calories: "250" }), "DELETE /foods/:id": () => undefined });
    renderApp(<Foods />);
    await screen.findByText("My granola");
    expect(screen.getByRole("button", { name: "Edit My granola" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit Shared rice" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit My granola" }));
    fireEvent.change(screen.getByLabelText("Calories"), { target: { value: "250" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.path === "/foods/f1")).toBe(true));
    expect(calls.find((c) => c.method === "PUT")!.body).toMatchObject({ calories: 250, name: "My granola" });

    fireEvent.click(await screen.findByRole("button", { name: "Delete My granola" }));
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.path === "/foods/f1")).toBe(true));
  });
});

describe("verify email", () => {
  it("uses the one-time link exactly once even when effects run twice (StrictMode)", async () => {
    const calls = mockApi({ "POST /auth/verify-email": () => ({ message: "ok" }) });
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={["/verify-email?token=abc"]}>
            <VerifyEmail />
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>
    );
    expect(await screen.findByText("Email verified")).toBeTruthy();
    expect(calls.filter((c) => c.path === "/auth/verify-email")).toHaveLength(1);
  });
});

describe("legal pages", () => {
  it("publish the terms and privacy policy with the under-13 rule and AI disclosure", () => {
    renderApp(<Terms />);
    expect(screen.getByText(/at least 13 years old/)).toBeTruthy();
    expect(screen.getByText(/Not medical advice/)).toBeTruthy();
    cleanupAndRender();
  });
});

function cleanupAndRender() {
  renderApp(<Privacy />);
  expect(screen.getAllByText(/Anthropic/).length).toBeGreaterThan(0);
}
