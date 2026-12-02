import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/prisma";
import { settings } from "@/lib/settings";
import { env } from "@/lib/env";
import { Brand } from "@/components/shell/AppShell";
import { ActionForm } from "@/components/ui/action-form";
import { Card, Button } from "@/components/ui";
import {
  HandleInput,
  MediaField,
  PortfolioEditor,
  ServicesEditor,
  WeekEditor,
} from "@/features/creators/components/editors";
import { clientStep, creatorStep } from "../actions";
import { PhoneField } from "@/components/ui/phone-field";
import { getCities, type CityRow } from "@/lib/cities";
import { isValidStoredPhone } from "@/lib/validation/phone";
import { ID_KINDS } from "@/lib/id-documents";

function CitySelect({ cities, value, label }: { cities: CityRow[]; value: string; label: string }) {
  const known = cities.some((c) => c.name === value) ? value : "";
  return (
    <label>
      {label}
      <select name="city" required defaultValue={known}>
        <option value="" disabled>
          Choose a city
        </option>
        <optgroup label="Karnataka">
          {cities.filter((c) => c.rank === 0).map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </optgroup>
        <optgroup label="Other cities">
          {cities.filter((c) => c.rank !== 0).map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
export const metadata = {
  title: "Account setup",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const { role } = await params;
  if (!["client", "creator"].includes(role)) notFound();
  const client = role === "client",
    u = await requireRole(client ? "CLIENT" : "CREATOR");
  if (u.onboardingCompletedAt) redirect("/" + role);
  const steps = client
    ? ["Your profile", "Your interests"]
    : [
        "Public profile",
        "Categories and skills",
        "Portfolio",
        "Services",
        "Availability and payouts",
      ];
  const step = Math.max(
    1,
    Math.min(
      Number((await searchParams).step) || u.onboardingStep,
      u.onboardingStep,
      steps.length,
    ),
  );
  const c = u.creator
    ? await db.creatorProfile.findUniqueOrThrow({
        where: { id: u.creator.id },
        include: {
          portfolio: { orderBy: { order: "asc" } },
          services: { orderBy: { order: "asc" } },
          rules: true,
        },
      })
    : null;
  const [cfg, cities] = await Promise.all([settings(), getCities()]);
  const cats = cfg.categories,
    upload = !!env.BLOB_READ_WRITE_TOKEN,
    phone = isValidStoredPhone(u.phone) ? u.phone! : "";
  return (
    <main className="narrow stack">
      <Brand />
      <Card className="stack">
        <div className="eyebrow">
          {role} onboarding · Step {step} of {steps.length}
        </div>
        <progress
          max={steps.length}
          value={step}
          aria-label="Onboarding progress"
        />
        <h1 style={{ fontSize: 36 }}>{steps[step - 1]}</h1>
        <ActionForm
          action={(client ? clientStep : creatorStep).bind(null, step)}
        >
          {client && step === 1 && (
            <>
              <PhoneField
                label="Mobile number"
                defaultValue={phone}
                defaultCountry={u.phoneCountry}
                required
                hint="Creators see this only after you request a booking."
              />
              <CitySelect cities={cities} value={u.client?.city ?? ""} label="City" />
              <MediaField upload={upload} initial={u.avatarUrl ?? ""} />
            </>
          )}
          {!client && step === 1 && c && (
            <>
              <HandleInput
                initial={c.handle.startsWith("draft-") ? "" : c.handle}
              />
              <PhoneField
                label="Mobile number"
                defaultValue={phone}
                defaultCountry={u.phoneCountry}
                required
                hint="Shared with clients only for confirmed bookings."
              />
              <CitySelect cities={cities} value={c.city} label="Service city" />
              {(["headline", "yearsExperience"] as const).map((k) => (
                <label key={k}>
                  {
                    {
                      headline: "Headline",
                      yearsExperience: "Years of experience",
                    }[k]
                  }
                  <input
                    required
                    name={k}
                    defaultValue={c[k]}
                    type={k === "yearsExperience" ? "number" : "text"}
                  />
                </label>
              ))}
              <label>
                Bio
                <textarea required name="bio" defaultValue={c.bio} />
              </label>
              <label>
                Languages (comma-separated)
                <input
                  name="languages"
                  required
                  defaultValue={c.languages.join(", ")}
                />
              </label>
              <MediaField upload={upload} initial={u.avatarUrl ?? ""} />
            </>
          )}
          {step === 2 && (
            <>
              <div className="row">
                {cats.map((x) => (
                  <label key={x} className="chip">
                    <input
                      type="checkbox"
                      name={client ? "interest" : "category"}
                      value={x}
                      defaultChecked={(client
                        ? u.client?.interests
                        : c?.categories
                      )?.includes(x)}
                    />
                    {x}
                  </label>
                ))}
              </div>
              {!client && c && (
                <>
                  <label>
                    Skills (comma-separated)
                    <input
                      name="skills"
                      defaultValue={c.skills.join(", ")}
                      required
                    />
                  </label>
                  <fieldset className="stack-sm">
                    <legend>Event types you cover</legend>
                    <div className="row">
                      {cfg.eventTypes.map((x) => (
                        <label key={x} className="chip">
                          <input type="checkbox" name="eventType" value={x} defaultChecked={c.eventTypes.includes(x)} />
                          {x}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="stack-sm">
                    <legend>Your styles</legend>
                    <div className="row">
                      {cfg.styleTags.map((x) => (
                        <label key={x} className="chip">
                          <input type="checkbox" name="style" value={x} defaultChecked={c.styles.includes(x)} />
                          {x}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label>
                    Travel radius from {c.city || "your city"} (km)
                    <input type="number" name="radiusKm" min={5} max={500} required defaultValue={c.radiusKm} />
                  </label>
                  <div className="find-grid">
                    <label>
                      Starting price (₹)
                      <input
                        type="number"
                        name="priceMin"
                        min={0}
                        step={500}
                        required
                        defaultValue={c.priceMinInPaise != null ? c.priceMinInPaise / 100 : ""}
                      />
                    </label>
                    <label>
                      Highest price (₹)
                      <input
                        type="number"
                        name="priceMax"
                        min={500}
                        step={500}
                        required
                        defaultValue={c.priceMaxInPaise != null ? c.priceMaxInPaise / 100 : ""}
                      />
                    </label>
                  </div>
                </>
              )}
            </>
          )}
          {step === 3 && c && (
            <>
              <p>Add at least three projects. Six or more is recommended: complete portfolios rank higher.</p>
              <PortfolioEditor initial={c.portfolio} upload={upload} />
            </>
          )}
          {step === 4 && c && (
            <ServicesEditor
              categories={c.categories}
              initial={c.services.map((s) => ({
                title: s.title,
                description: s.description,
                category: s.category,
                price: s.priceInPaise / 100,
                durationMinutes: s.durationMinutes,
                deliveryDays: s.deliveryDays,
                inclusions: s.inclusions.join(", "),
              }))}
            />
          )}{" "}
          {step === 5 && c && (
            <>
              <p>Weekly availability in India Standard Time</p>
              <WeekEditor initial={c.rules} />
              <label>
                UPI ID
                <input name="payoutUpiId" />
              </label>
              <p>Or use bank details</p>
              <label>
                Bank name
                <input name="payoutBankName" />
              </label>
              <label>
                Last four account digits
                <input
                  name="payoutAccountLast4"
                  maxLength={4}
                  pattern="[0-9]{4}"
                />
              </label>
              <fieldset className="stack-sm">
                <legend>Identity check (private)</legend>
                <p className="muted">
                  Only TAGX admins see this file. It is used once to verify you and is never shown on
                  your profile.
                </p>
                <label>
                  ID type
                  <select name="idKind" required defaultValue="">
                    <option value="" disabled>
                      Choose an ID
                    </option>
                    {ID_KINDS.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Photo or PDF of your ID (max 5 MB)
                  <input type="file" name="idFile" required accept="image/jpeg,image/png,image/webp,application/pdf" />
                </label>
                <p className="notice">
                  Mask your ID number before uploading. For Aadhaar, cover the first 8 digits; for
                  other IDs, cover all but the last 4 characters.
                </p>
                <label className="check-row">
                  <input type="checkbox" name="idMasked" required /> I have masked my ID number
                </label>
              </fieldset>
            </>
          )}
          <div className="between">
            {step > 1 && <Link href={"?step=" + (step - 1)}>Back</Link>}
            <Button variant="primary">
              {step === steps.length
                ? client
                  ? "Finish setup"
                  : "Submit for review"
                : "Save and continue"}
            </Button>
          </div>
        </ActionForm>
      </Card>
    </main>
  );
}
