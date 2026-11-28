"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

const DEMO = { owner: "admin@demo.clinic-stock.app", cashier: "staff@demo.clinic-stock.app", store: "store@demo.clinic-stock.app" } as const;

export async function signIn(_: LoginState, form: FormData): Promise<LoginState> {
  const demo = form.get("demo");
  let email = String(form.get("email") ?? "").trim();
  let password = String(form.get("password") ?? "");

  if (demo === "owner" || demo === "cashier" || demo === "store") {
    if (!process.env.DEMO_PASSWORD) return { error: "Demo login is not set up on this server." };
    email = DEMO[demo];
    password = process.env.DEMO_PASSWORD;
  }
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email or password is wrong." };
  redirect(demo === "cashier" ? "/pos" : "/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
