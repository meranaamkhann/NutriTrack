import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BarcodeLookup } from "../src/components/diary/BarcodeLookup";
import { WaterCard } from "../src/components/WaterCard";
import { addDays, todayString } from "../src/lib/dates";
import { AdminFoods } from "../src/pages/AdminFoods";
import { Dashboard } from "../src/pages/Dashboard";
import { mockApi, renderApp } from "./helpers";

const today = todayString();
const food = (over: Record<string, unknown> = {}) => ({
  id: "f1", name: "Hazelnut spread", brand: "Acme", servingSize: "100", servingUnit: "G", calories: "539", proteinG: "6.3",
  carbG: "57.5", fatG: "30.9", fiberG: "3.4", source: "IMPORTED", ownerId: null, verificationStatus: "UNVERIFIED", ...over
});

describe("water", () => {
  it("adds to the day's running total", async () => {
    const calls = mockApi({ "GET /water": () => ({ date: today, ml: 500 }), "PUT /water": () => ({ date: today, ml: 750 }) });
    renderApp(<WaterCard date={today} />);
    expect(await screen.findByText("500 ml")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add 250 ml of water" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    expect(calls.find((c) => c.method === "PUT")!.body).toEqual({ date: today, ml: 750 });
  });

  it("can't go below zero", async () => {
    mockApi({ "GET /water": () => ({ date: today, ml: 0 }) });
    renderApp(<WaterCard date={today} />);
    await screen.findByText("0 ml");
    expect((screen.getByRole("button", { name: "Remove 250 ml of water" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("barcode lookup", () => {
  it("hands the found food back", async () => {
    const found = vi.fn();
    const calls = mockApi({ "GET /foods/barcode/:code": () => food() });
    renderApp(<BarcodeLookup onFound={found} />);
    fireEvent.change(screen.getByLabelText("Barcode number"), { target: { value: "3017 620 422003" } });
    fireEvent.click(screen.getByRole("button", { name: "Look up" }));
    await waitFor(() => expect(found).toHaveBeenCalled());
    expect(found.mock.calls[0][0].name).toBe("Hazelnut spread");
    expect(calls.some((c) => c.path === "/foods/barcode/3017620422003")).toBe(true); // spaces removed
  });

  it("rejects something that isn't a barcode without calling the server", async () => {
    const found = vi.fn();
    const calls = mockApi({ "GET /foods/barcode/:code": () => food() });
    renderApp(<BarcodeLookup onFound={found} />);
    fireEvent.change(screen.getByLabelText("Barcode number"), { target: { value: "12ab" } });
    fireEvent.click(screen.getByRole("button", { name: "Look up" }));
    expect(await screen.findByText(/8 to 14 digits/)).toBeTruthy();
    expect(calls.some((c) => c.path.startsWith("/foods/barcode"))).toBe(false);
    expect(found).not.toHaveBeenCalled();
  });

  it("shows the server's reason when a product isn't found", async () => {
    mockApi({ "GET /foods/barcode/:code": () => ({ __status: 404, body: { error: "NOT_FOUND", message: "We couldn't find that product." } }) });
    renderApp(<BarcodeLookup onFound={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Barcode number"), { target: { value: "12345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Look up" }));
    expect(await screen.findByText("We couldn't find that product.")).toBeTruthy();
  });

  it("only offers the camera where the browser can read barcodes", () => {
    mockApi({});
    renderApp(<BarcodeLookup onFound={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /scan a barcode/i })).toBeNull(); // jsdom has no BarcodeDetector
  });
});

describe("food review (admin)", () => {
  it("turns away people who aren't admins", async () => {
    mockApi({ "GET /account/me": () => ({ id: "u", email: "a@b.co", emailVerified: true, role: "USER", createdAt: "2026-01-01" }) });
    renderApp(<AdminFoods />);
    expect(await screen.findByText("Admins only")).toBeTruthy();
  });

  it("lets an admin verify a food", async () => {
    const calls = mockApi({
      "GET /account/me": () => ({ id: "u", email: "a@b.co", emailVerified: true, role: "ADMIN", createdAt: "2026-01-01" }),
      "GET /admin/foods": () => ({ items: [food()], hasMore: false }),
      "PUT /admin/foods/:id/verify": () => food({ verificationStatus: "VERIFIED" })
    });
    renderApp(<AdminFoods />);
    fireEvent.click(await screen.findByRole("button", { name: "Verify Hazelnut spread" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    expect(calls.find((c) => c.method === "PUT")!.path).toBe("/admin/foods/f1/verify");
    expect(calls.find((c) => c.method === "PUT")!.body).toEqual({ status: "VERIFIED" });
  });
});

describe("copy yesterday", () => {
  it("copies the previous day onto the one being viewed", async () => {
    const calls = mockApi({
      "GET /diary": () => ({ date: today, goal: null, entries: [] }),
      "GET /users/me": () => ({ displayName: "A", unitPref: "METRIC" }),
      "GET /water": () => ({ date: today, ml: 0 }),
      "GET /progress": () => ({ days: [] }),
      "POST /logs/copy": () => ({ copied: 3, available: 3 })
    });
    renderApp(<Dashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Copy yesterday" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/logs/copy")).toBe(true));
    expect(calls.find((c) => c.path === "/logs/copy")!.body).toEqual({ fromDate: addDays(today, -1), toDate: today });
    expect(await screen.findByText("Copied 3 entries from yesterday.")).toBeTruthy();
  });

  it("says so plainly when there was nothing to copy", async () => {
    mockApi({
      "GET /diary": () => ({ date: today, goal: null, entries: [] }),
      "GET /users/me": () => ({ displayName: "A", unitPref: "METRIC" }),
      "GET /water": () => ({ date: today, ml: 0 }),
      "GET /progress": () => ({ days: [] }),
      "POST /logs/copy": () => ({ copied: 0, available: 0 })
    });
    renderApp(<Dashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Copy yesterday" }));
    expect(await screen.findByText(/Nothing was logged on/)).toBeTruthy();
  });
});
