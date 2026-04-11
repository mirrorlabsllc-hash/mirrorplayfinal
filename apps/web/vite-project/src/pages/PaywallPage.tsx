import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { upgradeToPro, restorePurchases } from "@/lib/upgrade";
import { profileQueryKey } from "@/hooks/useProfile";
import { track, AnalyticsEvent } from "@/lib/analytics";
import {
  fetchRolloutDecision,
  type RolloutDecision,
} from "@/pages/dashboard/lib/analyticsApi";
import {
  PAYWALL_EXPERIMENTS,
  getAssignmentsFromRollouts,
  type VariantAssignments,
} from "@/lib/experiments";
import "./PaywallPage.css";

const defaultAssignments: VariantAssignments = {
  paywall_headline: "A",
  cta_text: "A",
};

export default function PaywallPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState(defaultAssignments);
  const [assignmentsReady, setAssignmentsReady] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"annual" | "monthly">("annual");

  const source = (location.state as { source?: string } | null)?.source ?? "direct";

  useEffect(() => {
    let cancelled = false;

    async function loadAssignments() {
      const [headlineRollout, ctaRollout] = await Promise.all([
        fetchRolloutDecision("paywall_headline"),
        fetchRolloutDecision("cta_text"),
      ]);

      const headlineByExperiment: Record<string, RolloutDecision> = headlineRollout
        ? { paywall_headline: headlineRollout }
        : {};
      const ctaByExperiment: Record<string, RolloutDecision> = ctaRollout
        ? { cta_text: ctaRollout }
        : {};

      if (!cancelled) {
        setAssignments(
          getAssignmentsFromRollouts({
            ...headlineByExperiment,
            ...ctaByExperiment,
          }),
        );
        setAssignmentsReady(true);
      }
    }

    void loadAssignments();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!assignmentsReady) return;

    const variantHeadline = assignments.paywall_headline;
    const variantCta = assignments.cta_text;

    track(AnalyticsEvent.PAYWALL_VIEWED, {
      source,
      experiment: "paywall_headline",
      variant: variantHeadline,
    });
    track(AnalyticsEvent.PAYWALL_VIEWED, {
      source,
      experiment: "cta_text",
      variant: variantCta,
    });
  }, [assignmentsReady, source, assignments.paywall_headline, assignments.cta_text]);

  const trackCtaClick = () => {
    track(AnalyticsEvent.PAYWALL_CTA_CLICKED, {
      plan: selectedPlan,
      source,
      experiment: "paywall_headline",
      variant: assignments.paywall_headline,
    });
    track(AnalyticsEvent.PAYWALL_CTA_CLICKED, {
      plan: selectedPlan,
      source,
      experiment: "cta_text",
      variant: assignments.cta_text,
    });
  };

  const trackPurchaseSuccess = (tier: string) => {
    track(AnalyticsEvent.PURCHASE_SUCCESS, {
      plan: selectedPlan,
      tier,
      source,
      experiment: "paywall_headline",
      variant: assignments.paywall_headline,
    });
    track(AnalyticsEvent.PURCHASE_SUCCESS, {
      plan: selectedPlan,
      tier,
      source,
      experiment: "cta_text",
      variant: assignments.cta_text,
    });
  };

  const handlePurchase = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);

    const tier = selectedPlan === "annual" ? "pro_yearly" : "pro_monthly";
    track(AnalyticsEvent.PURCHASE_STARTED, { plan: selectedPlan, tier, source });
    trackCtaClick();

    try {
      const result = await upgradeToPro({ tier });

      if (result.success) {
        trackPurchaseSuccess(tier);
        await queryClient.invalidateQueries({ queryKey: [...profileQueryKey] });
        navigate("/", { replace: true });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      track(AnalyticsEvent.PURCHASE_FAILED, {
        plan: selectedPlan,
        tier,
        source,
        error: message,
      });
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    setError(null);
    track(AnalyticsEvent.RESTORE_CLICKED, { source });

    try {
      const result = await restorePurchases();

      if (result.success) {
        track(AnalyticsEvent.RESTORE_SUCCESS, { source });
        await queryClient.invalidateQueries({ queryKey: [...profileQueryKey] });
        navigate("/", { replace: true });
      } else {
        setError("No active subscription found");
      }
    } catch {
      setError("Restore failed — try again later");
    } finally {
      setRestoring(false);
    }
  };

  const headline = PAYWALL_EXPERIMENTS.paywall_headline[assignments.paywall_headline].value;
  const ctaText = PAYWALL_EXPERIMENTS.cta_text[assignments.cta_text].value;

  return (
    <div className="pricing-root">
      <div className="pricing-container">
        {/* HEADER */}
        <div className="header">
          <p className="badge">Mirror Play Pro</p>
          <h1>{headline}</h1>
          <p className="sub">
            You're already doing the work.
            <br />
            Now see what actually matters.
          </p>
        </div>

        {/* LIVE EXAMPLE */}
        <div className="card">
          <p className="label">You said</p>
          <p className="text">"I don't care, do whatever you want."</p>

          <p className="label">What happened</p>
          <p className="bullet">→ Tone became dismissive</p>
          <p className="bullet">→ Conversation escalated</p>

          <p className="label">What you could've said</p>
          <div className="blur-box">
            <span className="lock">🔒</span>
          </div>
        </div>

        {/* BENEFITS */}
        <div className="card">
          <p>✔ Real-time conversation feedback</p>
          <p>✔ Identify mistakes instantly</p>
          <p>✔ Improve how you communicate</p>
        </div>

        {/* PRICING */}
        <div className="pricing-options">
          <div
            className={`plan${selectedPlan === "annual" ? " active" : ""}`}
            onClick={() => setSelectedPlan("annual")}
          >
            <p className="price">$59.99 / year</p>
            <p className="sub-price">$5.00 / month billed annually</p>
          </div>

          <div
            className={`plan${selectedPlan === "monthly" ? " active" : ""}`}
            onClick={() => setSelectedPlan("monthly")}
          >
            <p className="price">$9.99 / month</p>
            <p className="sub-price">Cancel anytime</p>
          </div>
        </div>

        {/* ERROR */}
        {error && <p className="error-msg">{error}</p>}

        {/* CTA */}
        <button className="cta" onClick={() => void handlePurchase()} disabled={loading}>
          {loading ? "Processing…" : ctaText}
        </button>

        <button className="skip" onClick={() => navigate(-1)}>
          Not now
        </button>

        <button className="restore" onClick={handleRestore} disabled={restoring}>
          {restoring ? "Restoring…" : "Already subscribed? Restore purchases"}
        </button>
      </div>
    </div>
  );
}
