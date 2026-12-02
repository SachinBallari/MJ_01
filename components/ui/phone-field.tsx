"use client";
import { useState } from "react";
import PhoneInput from "react-phone-number-input/max";
import flags from "react-phone-number-input/flags";
import { getExampleNumber, type CountryCode } from "libphonenumber-js/max";
import examples from "libphonenumber-js/mobile/examples";
import "react-phone-number-input/style.css";
import { checkPhone, DEFAULT_COUNTRY, phoneMessage } from "@/lib/validation/phone";

/**
 * Country-aware mobile number input. Submits `phone` (E.164) and
 * `phoneCountry` (ISO code) as hidden fields; the server re-validates with
 * the shared phoneSchema.
 */
export function PhoneField({
  label = "Mobile number",
  defaultValue = "",
  defaultCountry,
  required = true,
  hint,
}: {
  label?: string;
  defaultValue?: string | null;
  defaultCountry?: string | null;
  required?: boolean;
  hint?: string;
}) {
  const [value, setValue] = useState<string | undefined>(defaultValue || undefined);
  const [country, setCountry] = useState<CountryCode>(
    (defaultCountry as CountryCode) || DEFAULT_COUNTRY,
  );
  const [touched, setTouched] = useState(false);
  const example = getExampleNumber(country, examples)?.formatNational();
  const check = value ? checkPhone(value, country) : null;
  const error = !touched
    ? ""
    : check && !check.ok
      ? check.error
      : required && !value
        ? phoneMessage(country)
        : "";
  return (
    <div className="phone-field">
      <label htmlFor="phone-input">{label}</label>
      <PhoneInput
        id="phone-input"
        flags={flags}
        defaultCountry={country}
        country={country}
        onCountryChange={(c) => c && setCountry(c)}
        international={false}
        value={value}
        onChange={setValue}
        onBlur={() => setTouched(true)}
        placeholder={example ? "e.g. " + example : undefined}
        aria-invalid={!!error}
        aria-describedby="phone-help"
        countrySelectProps={{ "aria-label": "Country" }}
      />
      <input type="hidden" name="phone" value={value ?? ""} />
      <input type="hidden" name="phoneCountry" value={country} />
      <small id="phone-help" className={error ? "error-text" : "muted"}>
        {error || hint || "Used for booking updates. Pick your country first."}
      </small>
    </div>
  );
}
