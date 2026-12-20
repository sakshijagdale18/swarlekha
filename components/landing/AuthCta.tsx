"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

// Finds out (in the browser) whether the visitor is already logged in.
function useLoggedIn(): boolean {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    let active = true;
    try {
      createClient()
        .auth.getUser()
        .then(({ data }) => {
          if (active) setLoggedIn(!!data.user);
        })
        .catch(() => {});
    } catch {
      // no Supabase settings available: treat the visitor as logged out
    }
    return () => {
      active = false;
    };
  }, []);
  return loggedIn;
}

// Top-right buttons in the navigation bar.
export function NavActions() {
  const loggedIn = useLoggedIn();
  if (loggedIn) {
    return (
      <div className="lp-nav-actions">
        <Link href="/shop" className="sk-btn sk-btn-primary">
          Open my khata
        </Link>
      </div>
    );
  }
  return (
    <div className="lp-nav-actions">
      <Link href="/login" className="lp-nav-link">
        Log in
      </Link>
      <Link href="/login?mode=signup" className="sk-btn sk-btn-primary">
        Start free
      </Link>
    </div>
  );
}

// The big "start" button, used in the hero and at the bottom of the page.
export function StartButton({ guestLabel = "Start your khata" }: { guestLabel?: string }) {
  const loggedIn = useLoggedIn();
  return (
    <Link href={loggedIn ? "/shop" : "/login?mode=signup"} className="sk-btn sk-btn-primary">
      {loggedIn ? "Open my khata" : guestLabel}
    </Link>
  );
}
