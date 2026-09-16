import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "./reset-password-form";

/* Never indexed: the URL carries a one-time reset token in its query
   string, so it must not land in a search index or a cache. (Referrer-
   Policy: no-referrer in next.config.ts keeps it out of referrer logs.) */
export const metadata: Metadata = {
  title: "Reset password — Parts Map",
  robots: { index: false, follow: false },
};

/* useSearchParams (reading the emailed link's ?token=) requires a Suspense
 * boundary in the app router — this file stays a server component so that
 * boundary can wrap the client form below it. */
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
