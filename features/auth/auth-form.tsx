"use client";
import { useState } from "react";
import Link from "next/link";
import { Camera, BriefcaseBusiness, Eye, EyeOff, Check, ShieldCheck } from "lucide-react";
import { login, signup, forgot, reset } from "@/features/auth/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Brand } from "@/components/shell/AppShell";
import { Button, Card } from "@/components/ui";
import { passwordRules, passwordStrength } from "@/lib/validation/password";

type Mode = "login" | "signup" | "admin" | "forgot" | "reset";

function PasswordInput({
  name,
  label,
  autoComplete,
  onChange,
}: {
  name: string;
  label: string;
  autoComplete: string;
  onChange?: (v: string) => void;
}) {
  const [shown, setShown] = useState(false);
  return (
    <label>
      {label}
      <span className="password-field">
        <input
          name={name}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={72}
          onChange={(e) => onChange?.(e.target.value)}
        />
        <button
          type="button"
          className="icon ghost-icon"
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}

const strengthLabel = ["Too weak", "Weak", "Fair", "Good", "Strong"];

export function AuthForm({
  mode,
  callbackUrl = "",
  token = "",
  role = "CLIENT",
  notice,
}: {
  mode: Mode;
  callbackUrl?: string;
  token?: string;
  role?: string;
  notice?: string;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const actions = { login, admin: login, signup, forgot, reset };
  const isNew = mode === "signup" || mode === "reset";
  const strength = passwordStrength(password);
  const heading = {
    login: "Sign in to TAGX",
    signup: "Create your account",
    admin: "Admin sign in",
    forgot: "Reset your password",
    reset: "Set a new password",
  }[mode];
  const intro = {
    login: "Clients, creators and admins all sign in here.",
    signup: "Hire creative talent in Karnataka, or list your services.",
    admin: "For the TAGX operations team. Access is limited to approved admin emails.",
    forgot: "Enter your account email and we'll send a link that works for 30 minutes.",
    reset: "Choose a password you haven't used here before.",
  }[mode];
  return (
    <main className="narrow stack auth-page">
      <Brand />
      <Card className={"stack" + (mode === "admin" ? " admin-auth" : "")}>
        {mode === "admin" && (
          <span className="eyebrow row">
            <ShieldCheck size={16} /> Admin console
          </span>
        )}
        <h1 className="auth-title">{heading}</h1>
        <p>{intro}</p>
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        <ActionForm action={actions[mode]}>
          <input
            type="hidden"
            name="portal"
            value={mode === "admin" ? "admin" : "public"}
          />
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          {mode === "signup" && (
            <>
              <fieldset className="role-options">
                <legend>I want to</legend>
                {(
                  [
                    ["CLIENT", "Hire talent", "Find and book creators for an event or project", BriefcaseBusiness],
                    ["CREATOR", "Offer my services", "List your work, prices and availability", Camera],
                  ] as const
                ).map(([v, label, hint, Icon]) => (
                  <label className="role-card" key={v}>
                    <input
                      type="radio"
                      name="role"
                      value={v}
                      defaultChecked={v === role}
                      required
                    />
                    <Icon size={20} />
                    <span>
                      <b>{label}</b>
                      <small>{hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label>
                Full name
                <input name="name" autoComplete="name" required maxLength={80} />
              </label>
            </>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
              />
            </label>
          )}
          {mode === "reset" && <input type="hidden" name="token" value={token} />}
          {mode !== "forgot" && (
            <PasswordInput
              name="password"
              label={isNew ? "New password" : "Password"}
              autoComplete={isNew ? "new-password" : "current-password"}
              onChange={setPassword}
            />
          )}
          {isNew && (
            <>
              <div className="strength" data-level={strength}>
                <span className="strength-bar" aria-hidden>
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} data-on={n <= strength} />
                  ))}
                </span>
                <small aria-live="polite">
                  Strength: {password ? strengthLabel[strength] : "—"}
                </small>
              </div>
              <ul className="rule-list" aria-label="Password rules">
                {passwordRules.map((r) => (
                  <li key={r.id} data-ok={r.test(password)}>
                    <Check size={14} /> {r.label}
                  </li>
                ))}
              </ul>
              <PasswordInput
                name="confirm"
                label="Confirm password"
                autoComplete="new-password"
                onChange={setConfirm}
              />
              {confirm && confirm !== password && (
                <small className="error-text">Passwords do not match</small>
              )}
            </>
          )}
          {(mode === "login" || mode === "admin") && (
            <div className="between">
              <label className="check-row">
                <input type="checkbox" name="remember" />
                {mode === "admin" ? "Keep me signed in (8 hours max)" : "Remember me for 30 days"}
              </label>
              <Link className="text-link" href="/forgot-password">
                Forgot password?
              </Link>
            </div>
          )}
          {mode === "signup" && (
            <div className="stack-sm">
              <label className="check-row">
                <input type="checkbox" name="age" required />
                I am 18 or older
              </label>
              <label className="check-row">
                <input type="checkbox" name="terms" required />
                <span>
                  I agree to the <Link className="text-link" href="/terms">terms</Link> and{" "}
                  <Link className="text-link" href="/privacy">privacy policy</Link>
                </span>
              </label>
              <label className="check-row">
                <input type="checkbox" name="consent" />
                Use my activity to improve recommendations (optional)
              </label>
            </div>
          )}
          <Button variant="primary" size="lg">
            {
              {
                login: "Sign in",
                admin: "Sign in to admin",
                signup: "Create account",
                forgot: "Send reset link",
                reset: "Save new password",
              }[mode]
            }
          </Button>
        </ActionForm>
        {mode === "login" && (
          <p>
            New to TAGX? <Link className="text-link" href="/signup">Create an account</Link>
          </p>
        )}
        {mode === "signup" && (
          <p>
            Already have an account? <Link className="text-link" href="/login">Sign in</Link>
          </p>
        )}
        {(mode === "forgot" || mode === "reset") && (
          <Link className="text-link" href="/login">
            Back to sign in
          </Link>
        )}
      </Card>
    </main>
  );
}
