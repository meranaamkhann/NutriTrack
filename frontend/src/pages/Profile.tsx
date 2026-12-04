import { PageHeader } from "../components/ui";
import { ProfileTab } from "./settings/ProfileTab";

export function Profile() {
  return (
    <div>
      <PageHeader title="Profile" subtitle="The details your calorie target is calculated from." />
      <ProfileTab />
    </div>
  );
}
