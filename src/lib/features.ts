import { FREE_MONTHLY_DOCUMENT_LIMIT } from "@/lib/constants";

export type ProfileRow = {
  plan: string;
  subscription_status: string;
};

function periodKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function isPastDue(profile: ProfileRow | null) {
  return profile?.subscription_status === "past_due";
}

export function isPro(profile: ProfileRow | null) {
  return profile?.plan === "pro" && !isPastDue(profile);
}

export function canCreateDocument(
  profile: ProfileRow | null,
  monthlyCount: number
): { ok: true } | { ok: false; reason: string } {
  if (!profile) return { ok: false, reason: "Not signed in." };
  if (isPastDue(profile)) {
    return { ok: false, reason: "Update billing to continue creating documents." };
  }
  if (profile.plan === "pro") return { ok: true };
  if (monthlyCount >= FREE_MONTHLY_DOCUMENT_LIMIT) {
    return {
      ok: false,
      reason: `Free plan allows ${FREE_MONTHLY_DOCUMENT_LIMIT} documents per month. Upgrade to continue.`,
    };
  }
  return { ok: true };
}

export function canSendForReview(profile: ProfileRow | null) {
  if (!profile) return { ok: false as const, reason: "Not signed in." };
  if (isPastDue(profile)) return { ok: false as const, reason: "Resolve billing to send for review." };
  if (!isPro(profile)) {
    return { ok: false as const, reason: "Multi-reviewer workflows are available on Pro." };
  }
  return { ok: true as const };
}

export function canExportPdf(profile: ProfileRow | null) {
  if (!profile) return { ok: false as const, reason: "Not signed in." };
  if (isPastDue(profile)) return { ok: false as const, reason: "Resolve billing to export PDFs." };
  if (!isPro(profile)) {
    return { ok: false as const, reason: "PDF export with branding is available on Pro." };
  }
  return { ok: true as const };
}

export function canUseMissingScopeAi(profile: ProfileRow | null) {
  if (!profile) return { ok: false as const, reason: "Not signed in." };
  if (isPastDue(profile)) return { ok: false as const, reason: "Resolve billing to use Missing Scope AI." };
  if (!isPro(profile)) {
    return { ok: false as const, reason: "Missing Scope AI is available on Pro." };
  }
  return { ok: true as const };
}

export function currentUsagePeriod() {
  return periodKey();
}
