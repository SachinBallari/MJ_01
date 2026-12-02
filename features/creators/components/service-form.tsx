import type { Service } from "@prisma/client";
import { Button } from "@/components/ui";
import { ActionForm } from "@/components/ui/action-form";
import { saveService } from "@/features/creators/actions";
export function ServiceForm({
  service,
  categories,
}: {
  service?: Service;
  categories: string[];
}) {
  return (
    <ActionForm action={saveService.bind(null, service?.id ?? null)}>
      <label>
        Service title
        <input name="title" required defaultValue={service?.title} />
      </label>
      <label>
        Description
        <textarea name="description" defaultValue={service?.description} />
      </label>
      <label>
        Category
        <select name="category" defaultValue={service?.category}>
          {categories.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <div className="grid">
        {[
          ["price", "Price (₹)", service ? service.priceInPaise / 100 : 1500],
          [
            "durationMinutes",
            "Duration in minutes",
            service?.durationMinutes ?? 60,
          ],
          ["deliveryDays", "Delivery days", service?.deliveryDays ?? 3],
        ].map(([name, label, value]) => (
          <label key={name}>
            {label}
            <input
              required
              name={String(name)}
              type="number"
              min={name === "durationMinutes" ? 15 : 1}
              defaultValue={value}
            />
          </label>
        ))}
      </div>
      <label>
        Inclusions (comma-separated)
        <input
          name="inclusions"
          defaultValue={service?.inclusions.join(", ")}
        />
      </label>
      <Button variant="primary">Save service</Button>
    </ActionForm>
  );
}
