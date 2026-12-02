import { Link } from "react-router-dom";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/ui";

export function NotFound() {
  return (
    <AuthLayout title="Page not found" subtitle="That page doesn't exist or has moved.">
      <Link to="/">
        <Button className="w-full">Go to NutriTrack</Button>
      </Link>
    </AuthLayout>
  );
}
