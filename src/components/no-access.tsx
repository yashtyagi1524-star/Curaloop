import { Lock } from "lucide-react";
import { Card, EmptyState } from "./ui";

export function NoAccess({ what }: { what: string }) {
  return (
    <Card>
      <EmptyState
        icon={<Lock className="size-6" />}
        title="You don't have access to this section"
        body={`The patient hasn't shared ${what} with you. Ask them to update your Care Circle permission.`}
      />
    </Card>
  );
}
