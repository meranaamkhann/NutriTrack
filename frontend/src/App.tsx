import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { AppShell } from "./components/AppShell";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { VerifyEmail } from "./pages/VerifyEmail";
import { NotFound } from "./pages/NotFound";
const Terms = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })));
import { Dashboard } from "./pages/Dashboard";
const Foods = lazy(() => import("./pages/Foods").then((m) => ({ default: m.Foods })));
const Recipes = lazy(() => import("./pages/Recipes").then((m) => ({ default: m.Recipes })));
const RecipeDetail = lazy(() => import("./pages/RecipeDetail").then((m) => ({ default: m.RecipeDetail })));
const Weight = lazy(() => import("./pages/Weight").then((m) => ({ default: m.Weight })));
const Progress = lazy(() => import("./pages/Progress").then((m) => ({ default: m.Progress })));
const Settings = lazy(() => import("./pages/Settings").then((m) => ({ default: m.Settings })));
const AdminFoods = lazy(() => import("./pages/AdminFoods").then((m) => ({ default: m.AdminFoods })));
const Profile = lazy(() => import("./pages/Profile").then((m) => ({ default: m.Profile })));
const Targets = lazy(() => import("./pages/Targets").then((m) => ({ default: m.Targets })));
const Security = lazy(() => import("./pages/Security").then((m) => ({ default: m.Security })));
const QuickAdd = lazy(() => import("./pages/QuickAdd").then((m) => ({ default: m.QuickAdd })));
const Setup = lazy(() => import("./pages/Setup").then((m) => ({ default: m.Setup })));

function ProtectedRoutes() {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-ink-soft">Loading…</div>
    );
  }
  if (status === "guest") return <Navigate to="/login" replace />;

  return <AppShell />;
}

const loading = <div className="flex min-h-[40vh] items-center justify-center text-sm text-ink-soft">Loading…</div>;

export default function App() {
  return (
    <Suspense fallback={loading}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route element={<ProtectedRoutes />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/foods" element={<Foods />} />
        <Route path="/recipes" element={<Recipes />} />
        <Route path="/recipes/:id" element={<RecipeDetail />} />
        <Route path="/weight" element={<Weight />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/admin" element={<AdminFoods />} />
      <Route path="/profile" element={<Profile />} />
        <Route path="/targets" element={<Targets />} />
        <Route path="/security" element={<Security />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/quick-add" element={<QuickAdd />} />
        <Route path="/setup" element={<Setup />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}
