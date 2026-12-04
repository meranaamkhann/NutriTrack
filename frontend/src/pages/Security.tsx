import { PageHeader } from "../components/ui";
import { SecurityTab } from "./settings/SecurityTab";

export function Security() {
  return (
    <div>
      <PageHeader title="Security" subtitle="Your password and the devices signed in to your account." />
      <SecurityTab />
    </div>
  );
}
