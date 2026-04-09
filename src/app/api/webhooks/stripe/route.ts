import { NextResponse } from "next/server";
import { headers } from "next/headers";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

function stripeCustomerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null {
  if (typeof customer === "string") return customer;
  if (customer && "deleted" in customer && customer.deleted) return null;
  if (customer && typeof customer === "object" && "id" in customer) return customer.id;
  return null;
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const body = await req.text();
  const headerList = await headers();
  const sig = headerList.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        const customerId = typeof session.customer === "string" ? session.customer : null;
        const subId =
          typeof session.subscription === "string" ? session.subscription : null;
        if (userId && customerId) {
          await admin
            .from("profiles")
            .update({
              stripe_customer_id: customerId,
              stripe_subscription_id: subId,
              plan: "pro",
              subscription_status: "active",
            })
            .eq("id", userId);
        }
        break;
      }
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = stripeCustomerId(invoice.customer);
        if (customerId) {
          await admin
            .from("profiles")
            .update({ subscription_status: "active" })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = stripeCustomerId(invoice.customer);
        if (customerId) {
          await admin
            .from("profiles")
            .update({ subscription_status: "past_due" })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : null;
        const periodEndUnix = sub.items?.data?.[0]?.current_period_end;
        if (customerId) {
          await admin
            .from("profiles")
            .update({
              stripe_subscription_id: sub.id,
              current_period_end: periodEndUnix
                ? new Date(periodEndUnix * 1000).toISOString()
                : null,
              cancel_at: sub.cancel_at ? new Date(sub.cancel_at * 1000).toISOString() : null,
              subscription_status:
                sub.status === "active" || sub.status === "trialing"
                  ? "active"
                  : sub.status === "past_due"
                    ? "past_due"
                    : "canceled",
            })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : null;
        if (customerId) {
          await admin
            .from("profiles")
            .update({
              plan: "free",
              subscription_status: "canceled",
              stripe_subscription_id: null,
              current_period_end: null,
              cancel_at: null,
            })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error("Stripe webhook handler error", e);
    return NextResponse.json({ error: "Handler error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
