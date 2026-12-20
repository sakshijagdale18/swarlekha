import type { Metadata } from "next";
import "@/components/shop.css";
import "@/components/auth/auth.css";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in to Swarlekha",
  description: "Log in or create your Swarlekha account to open your shop's khata.",
};

export default function LoginPage() {
  return <LoginForm />;
}
