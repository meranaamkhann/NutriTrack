/* oxlint-disable react/immutability, react/globals */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GettingStarted } from "../src/components/GettingStarted";
import { QuickCalories } from "../src/components/diary/QuickCalories";
import { UsualChips } from "../src/components/diary/UsualChips";
import { StreakNote } from "../src/components/StreakNote";
import { addDays, todayString } from "../src/lib/dates";
import { mockApi, renderApp } from "./helpers";

const today = todayString();
const banana = {
  id: "f-banana", name: "Banana", brand: null, servingSize: "1", servingUnit: "PIECE", calories: "105", proteinG: "1.3", carbG: "27", fatG: "0.4",
  source: "SYSTEM", ownerId: null, verificationStatus: "VERIFIED"
};

describe("one-tap logging", () => {
  it("adds the food with the amount you used last time, and Undo takes it back", async () => {
    const calls = mockApi({
      "GET /foods/usual": () => [{ food: banana, quantity: 2, kind: "usual", uses: 5 }],
      "POST /logs": () => ({ id: "log-1" }),
      "DELETE /logs/:id": () => undefined
    });
    renderApp(<UsualChips meal="BREAKFAST" date={today} />);
    expect(await screen.findByText("Your usual, one tap to add")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Add Banana, 2 pieces, to breakfast/ }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.path === "/logs")).toBe(true));
    expect(calls.find((c) => c.path === "/logs")!.body).toMatchObject({ foodId: "f-banana", quantity: 2, meal: "BREAKFAST", loggedDate: today });

    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
    expect(calls.find((c) => c.method === "DELETE")!.path).toBe("/logs/log-1");
  });

  it("calls suggestions for someone with no history 'common', not 'your usual'", async () => {
    mockApi({ "GET /foods/usual": () => [{ food: banana, quantity: 1, kind: "starter", uses: 0 }] });
    renderApp(<UsualChips meal="BREAKFAST" date={today} />);
    expect(await screen.findByText(/Common for breakfast/)).toBeTruthy();
    expect(screen.queryByText(/Your usual/)).toBeNull();
  });

  it("shows nothing at all when there is nothing to suggest", async () => {
    mockApi({ "GET /foods/usual": () => [] });
    const { container } = renderApp(<UsualChips meal="LUNCH" date={today} />);
    await waitFor(() => expect(container.querySelector("button")).toBeNull());
  });
});

describe("quick calories", () => {
  it("logs just a number, with an optional name", async () => {
    const calls = mockApi({ "POST /logs/quick": () => ({ id: "q1" }) });
    const done = vi.fn();
    renderApp(<QuickCalories date={today} initialMeal="LUNCH" onDone={done} />);
    fireEvent.change(screen.getByLabelText("Calories"), { target: { value: "650" } });
    fireEvent.change(screen.getByLabelText("What was it? (optional)"), { target: { value: "Office lunch" } });
    fireEvent.click(screen.getByRole("button", { name: "Add calories" }));
    await waitFor(() => expect(done).toHaveBeenCalledWith("Added 650 kcal to lunch"));
    expect(calls.find((c) => c.path === "/logs/quick")!.body).toMatchObject({ calories: 650, name: "Office lunch", meal: "LUNCH", loggedDate: today });
  });

  it("won't submit without a sensible number", () => {
    mockApi({});
    renderApp(<QuickCalories date={today} initialMeal="LUNCH" onDone={vi.fn()} />);
    expect((screen.getByRole("button", { name: "Add calories" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("getting started", () => {
  beforeEach(() => localStorage.clear());
  const render = (over: Partial<Parameters<typeof GettingStarted>[0]> = {}) =>
    renderApp(<GettingStarted hasTarget={true} hasLogged={false} hasWater={false} hasSecondDay={false} daysLogged={0} onLogFood={vi.fn()} {...over} />);

  it("doesn't tick anything the person hasn't actually done", () => {
    render();
    expect(screen.getByText("1 of 4 done")).toBeTruthy(); // only the target is real progress
  });

  it("keeps a step ticked once it has been done, even if the data later looks empty", () => {
    const first = render({ hasLogged: true });
    expect(screen.getByText("2 of 4 done")).toBeTruthy();
    first.unmount();
    render({ hasLogged: false });
    expect(screen.getByText("2 of 4 done")).toBeTruthy();
  });

  it("retires itself once someone has clearly got going, even if some steps were never ticked", () => {
    render({ hasLogged: true, daysLogged: 3 });
    expect(screen.queryByText(/of 4 done/)).toBeNull();
  });

  it("disappears by itself when everything is done, and can be hidden", () => {
    const all = render({ hasLogged: true, hasWater: true, hasSecondDay: true });
    expect(screen.queryByText(/of 4 done/)).toBeNull();
    all.unmount();
    localStorage.clear();
    render();
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByText(/of 4 done/)).toBeNull();
  });
});

describe("streak note", () => {
  const day = (n: number) => ({ date: addDays(today, n), totals: { calories: 1500, proteinG: 0, carbG: 0, fatG: 0 }, calorieTarget: 2000 });

  it("reports days in a row without any warning language", async () => {
    mockApi({ "GET /progress": () => ({ days: [day(-2), day(-1), day(0)] }) });
    renderApp(<StreakNote />);
    expect(await screen.findByText("3 days in a row")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/lose|risk|break|don't|keep it/i);
  });

  it("stays quiet when there is nothing worth saying", async () => {
    mockApi({ "GET /progress": () => ({ days: [day(-20)] }) });
    const { container } = renderApp(<StreakNote />);
    await waitFor(() => expect(container.textContent).toBe(""));
  });
});
