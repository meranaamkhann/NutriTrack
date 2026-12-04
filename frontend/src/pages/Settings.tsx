import { Navigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/ui";
import { AccountTab } from "./settings/AccountTab";

// Old links such as /settings?tab=targets now live at their own address.
const MOVED: Record<string, string> = { profile: "/profile", targets: "/targets", security: "/security" };

export function Settings() {
  const [params] = useSearchParams();
  const moved = MOVED[params.get("tab") ?? ""];
  if (moved) return <Navigate to={moved} replace />;

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your email, data export and account deletion." />
      <AccountTab />
    </div>
  );
}
