import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../src/lib/auth";
import { Security } from "../src/pages/Security";
import { Settings } from "../src/pages/Settings";
import { mockApi, renderApp } from "./helpers";

const account = { id: "u1", email: "a@example.com", emailVerified: true, pendingEmail: null, role: "USER" };

describe("settings is only the account section", () => {
  it("has no profile, targets or security tabs any more", async () => {
    mockApi({ "POST /auth/refresh": () => ({ accessToken: "t" }), "GET /account": () => account, "GET /account/me": () => account });
    renderApp(
      <AuthProvider>
        <Settings />
      </AuthProvider>,
      "/settings"
    );
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("tab", { name: "Daily targets" })).toBeNull();
  });

  it("sends old /settings?tab=… links to the page they moved to", async () => {
    mockApi({});
    renderApp(
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="/targets" element={<p>targets page</p>} />
        <Route path="/profile" element={<p>profile page</p>} />
        <Route path="/security" element={<p>security page</p>} />
      </Routes>,
      "/settings?tab=targets"
    );
    expect(await screen.findByText("targets page")).toBeTruthy();
  });

  it("security has its own page with its own heading", async () => {
    mockApi({ "GET /auth/sessions": () => [] });
    renderApp(<Security />, "/security");
    expect(await screen.findByRole("heading", { name: "Security" })).toBeTruthy();
  });
});
