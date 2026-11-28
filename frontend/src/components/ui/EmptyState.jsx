import { Card } from "./Card";

export function EmptyState({ title, description, action }) {
  return (
    <Card className="space-y-3 p-6 text-center">
      <h2 className="text-2xl font-bold">{title}</h2>
      {description && <p className="text-secundario">{description}</p>}
      {action}
    </Card>
  );
}
