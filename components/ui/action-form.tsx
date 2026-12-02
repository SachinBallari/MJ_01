"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { Result } from "@/lib/forms";
export function ActionForm({
  action,
  children,
  className = "form",
}: {
  action: (f: FormData) => Promise<Result | void>;
  children: React.ReactNode;
  className?: string;
}) {
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [devLink, setDevLink] = useState("");
  useEffect(() => setReady(true), []);
  const {
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();
  function submit(event: FormEvent<HTMLFormElement>) {
    const payload = new FormData(event.currentTarget);
    return handleSubmit(async () => {
      setError("");
      try {
        const result = await action(payload);
        if (result?.navigate) {
          window.location.assign(result.navigate);
          return;
        }
        if (result?.error) setError(result.error);
        if (result?.success) toast.success(result.success);
        if (result?.devLink) {
          setDevLink(result.devLink);
          toast.info("Development: reset link", { description: result.devLink });
        }
      } catch (e) {
        if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
        setError(
          "Your change could not be saved. Check the details and try again.",
        );
      }
    })(event);
  }
  return (
    <form className={className} method="post" onSubmit={submit}>
      <fieldset className="contents" disabled={!ready || isSubmitting}>
        {children}
      </fieldset>
      <noscript>Enable JavaScript to submit this form.</noscript>
      {devLink && (
        <p role="status" className="notice">
          Development mode: email is not configured.{" "}
          <a className="text-link" href={devLink}>
            Open the reset link
          </a>
        </p>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </form>
  );
}
