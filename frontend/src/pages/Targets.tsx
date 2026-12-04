import { PageHeader } from "../components/ui";
import { TargetsTab } from "./settings/TargetsTab";

export function Targets() {
  return (
    <div>
      <PageHeader title="Daily targets" subtitle="Your calorie and macro goals, and how they have changed." />
      <TargetsTab />
    </div>
  );
}
