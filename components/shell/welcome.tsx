"use client";
import { APP_NAME } from "@/lib/config";
import { useEffect } from "react";
import { toast } from "sonner";
export function Welcome() {
  useEffect(() => {
    toast.success(("Welcome to " + APP_NAME), { id: "welcome" });
  }, []);
  return null;
}
