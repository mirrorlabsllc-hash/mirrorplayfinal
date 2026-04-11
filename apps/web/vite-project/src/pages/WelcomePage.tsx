import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, Gauge, ShieldAlert, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfile, profileQueryKey } from "@/hooks/useProfile";
import { useOnboarding } from "@/contexts/OnboardingContext";
import {
  breakdownOptions,
  focusAreaOptions,
  getIntensityLabel,
} from "@/lib/profile";
import { cn } from "@/lib/utils";

type PreferencesPayload = {
  breakdownArea: string;
  focusArea?: string;
  intensity: number;
  note: string;
};

const steps = ["Intro", "Focus", "Intensity"];

async function savePreferences(payload: PreferencesPayload) {
  const response = await fetch("/api/mirror-play/profile/preferences", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

export default function WelcomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useProfile();
  const { skipForNow, completeOnboarding } = useOnboarding();

  const [step, setStep] = useState(0);
  const [breakdownArea, setBreakdownArea] = useState("");
  const [focusArea, setFocusArea] = useState("not_sure");
  const [intensity, setIntensity] = useState(58);
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);

  const nextPath = useMemo(() => {
    const state = location.state as { from?: string } | null;
    return state?.from ?? "/";
  }, [location.state]);

  const mutation = useMutation({
    mutationFn: savePreferences,
    onSuccess: async () => {
      completeOnboarding();
      await queryClient.invalidateQueries({ queryKey: profileQueryKey });
      navigate(nextPath, { replace: true });
    },
  });

  if (!isLoading && profile?.onboardingCompletedAt) {
    return <Navigate to={nextPath} replace />;
  }

  const stepValid =
    step === 0 ? true : step === 1 ? Boolean(breakdownArea) : intensity >= 0 && intensity <= 100;

  const handleNext = () => {
    if (!stepValid) {
      setTouched(true);
      return;
    }

    setTouched(false);
    if (step < steps.length - 1) {
      setStep((current) => current + 1);
      return;
    }

    mutation.mutate({
      breakdownArea,
      focusArea: focusArea === "not_sure" ? undefined : focusArea,
      intensity,
      note,
    });
  };

  const handleBack = () => {
    setTouched(false);
    setStep((current) => Math.max(0, current - 1));
  };

  const handleSkip = () => {
    skipForNow();
    navigate(nextPath, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(87,91,255,0.26),_transparent_34%),linear-gradient(180deg,_rgba(9,11,19,0.98),_rgba(5,7,14,1))] text-foreground">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.32em] text-primary/70">Mirror Play setup</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Tune the training room before your first rep.
            </h1>
          </div>
          <Button variant="ghost" onClick={handleSkip} className="text-xs text-muted-foreground hover:text-white">
            Skip for now
          </Button>
        </div>

        <div className="grid flex-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/6 p-6 shadow-[0_32px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(83,112,255,0.22),_transparent_32%),radial-gradient(circle_at_bottom_left,_rgba(61,196,255,0.12),_transparent_26%)]" />
            <div className="relative flex h-full flex-col">
              <div className="mb-8 flex items-center gap-2">
                {steps.map((label, index) => (
                  <div key={label} className="flex items-center gap-2">
                    <div
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold transition-all",
                        index <= step
                          ? "border-primary/60 bg-primary/18 text-white shadow-[0_0_24px_rgba(92,96,255,0.35)]"
                          : "border-white/10 bg-white/5 text-muted-foreground"
                      )}
                    >
                      {index + 1}
                    </div>
                    {index < steps.length - 1 && (
                      <div
                        className={cn(
                          "h-px w-8 sm:w-14",
                          index < step ? "bg-primary/60" : "bg-white/10"
                        )}
                      />
                    )}
                  </div>
                ))}
              </div>

              {step === 0 && (
                <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      60-second calibration
                    </div>
                    <h2 className="mt-5 max-w-xl text-4xl font-semibold leading-tight text-white sm:text-5xl">
                      Train for clarity under pressure, not generic chat.
                    </h2>
                    <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                      Mirror Play adapts the agent, feedback, and practice focus around how your
                      real conversations break down. Give it one minute and the sessions feel
                      sharper immediately.
                    </p>
                    <div className="mt-8 grid gap-3 sm:grid-cols-3">
                      {[
                        ["Signal", "Track where tension spikes in real time."],
                        ["Feedback", "Get meta coaching as valuable as the reply."],
                        ["Focus", "Aim each session at one communication muscle."],
                      ].map(([title, body]) => (
                        <div key={title} className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
                          <p className="text-sm font-semibold text-white">{title}</p>
                          <p className="mt-2 text-xs leading-6 text-slate-400">{body}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(13,19,35,0.94),rgba(6,9,18,0.84))] p-5 text-sm text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.2em] text-emerald-300">
                        Agent signal
                      </span>
                      <span className="text-xs text-slate-400">Live meta preview</span>
                    </div>
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                          <span>Emotional control</span>
                          <span>74</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/8">
                          <div className="h-full w-[74%] rounded-full bg-[linear-gradient(90deg,#5f7cff,#35d6ff)]" />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "Defensiveness rising",
                          "Topic: trust",
                          "Response type: de-escalate",
                        ].map((chip) => (
                          <span key={chip} className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-[11px] text-slate-300">
                            {chip}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs leading-6 text-slate-400">
                        This panel stays beside the session on desktop, and opens as a slide-up
                        sheet on smaller screens.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-primary/70">Step 2</p>
                    <h2 className="mt-3 text-3xl font-semibold text-white">Where do your conversations break down first?</h2>
                    <p className="mt-3 max-w-lg text-sm leading-7 text-slate-300">
                      Pick the pattern that usually throws you off. Then choose the first skill you
                      want the agent to reinforce.
                    </p>
                  </div>
                  <div className="rounded-[24px] border border-amber-300/16 bg-amber-300/6 p-4 text-sm text-amber-100">
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <p className="leading-6">
                        We only use this to tune the practice loop and feedback. You can adjust it
                        later from profile preferences once that surface exists.
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-3 text-sm font-semibold text-white">Breakdown area</p>
                    <div className="space-y-3">
                      {breakdownOptions.map((option) => {
                        const selected = breakdownArea === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setBreakdownArea(option.value)}
                            className={cn(
                              "w-full rounded-2xl border px-4 py-4 text-left transition-all",
                              selected
                                ? "border-primary/60 bg-primary/16 shadow-[0_18px_40px_rgba(84,93,255,0.16)]"
                                : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/7"
                            )}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <p className="text-sm font-semibold text-white">{option.label}</p>
                                <p className="mt-1 text-xs leading-6 text-slate-400">{option.description}</p>
                              </div>
                              <span
                                className={cn(
                                  "mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border",
                                  selected ? "border-primary bg-primary text-white" : "border-white/16"
                                )}
                              >
                                <span className={cn("h-2 w-2 rounded-full", selected ? "bg-white" : "bg-transparent")} />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {touched && !breakdownArea && (
                      <p className="mt-3 text-xs text-rose-300">Pick one breakdown area to continue.</p>
                    )}
                  </div>

                  <div>
                    <p className="mb-3 text-sm font-semibold text-white">Practice focus</p>
                    <div className="space-y-3">
                      {focusAreaOptions.map((option) => {
                        const selected = focusArea === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setFocusArea(option.value)}
                            className={cn(
                              "w-full rounded-2xl border px-4 py-4 text-left transition-all",
                              selected
                                ? "border-cyan-400/45 bg-cyan-400/10 shadow-[0_18px_40px_rgba(53,214,255,0.12)]"
                                : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/7"
                            )}
                          >
                            <p className="text-sm font-semibold text-white">{option.label}</p>
                            <p className="mt-1 text-xs leading-6 text-slate-400">{option.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-start">
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-primary/70">Step 3</p>
                    <h2 className="mt-3 text-3xl font-semibold text-white">How intense do your typical conversations feel?</h2>
                    <p className="mt-3 max-w-lg text-sm leading-7 text-slate-300">
                      This helps the agent choose how much pressure, pacing, and firmness to bring
                      into the room. Add a note if there is a pattern we should watch for.
                    </p>

                    <div className="mt-8 rounded-[24px] border border-white/10 bg-slate-950/36 p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-white">Typical heat level</p>
                          <p className="mt-1 text-xs text-slate-400">{getIntensityLabel(intensity)}</p>
                        </div>
                        <div className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-semibold text-white">
                          {Math.round(intensity)}
                        </div>
                      </div>
                      <div className="mt-6">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={intensity}
                          onChange={(event) => setIntensity(Number(event.target.value))}
                          className="welcome-slider w-full"
                        />
                        <div className="mt-2 flex justify-between text-[11px] uppercase tracking-[0.18em] text-slate-500">
                          <span>Calm</span>
                          <span>Mixed</span>
                          <span>Volatile</span>
                        </div>
                      </div>
                    </div>

                    <label className="mt-6 block text-sm font-semibold text-white">
                      Optional note
                      <textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        rows={4}
                        placeholder="Example: I stay calm until I feel cornered, then I get sharp."
                        className="mt-3 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </label>
                  </div>

                  <div className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(14,18,33,0.96),rgba(8,11,20,0.86))] p-6">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-cyan-300">
                      <Gauge className="h-3.5 w-3.5" />
                      Calibration preview
                    </div>
                    <div className="mt-5 space-y-4 text-sm text-slate-300">
                      <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Breakdown</p>
                        <p className="mt-2 text-base font-semibold text-white">
                          {breakdownOptions.find((option) => option.value == breakdownArea)?.label ?? "Not chosen yet"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Focus</p>
                        <p className="mt-2 text-base font-semibold text-white">
                          {focusAreaOptions.find((option) => option.value == focusArea)?.label ?? "Adaptive"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Intensity</p>
                        <p className="mt-2 text-base font-semibold text-white">{getIntensityLabel(intensity)}</p>
                        <p className="mt-2 text-xs leading-6 text-slate-400">
                          The live meta panel will mirror this context while the agent tracks trust,
                          frustration, openness, and topic drift in every turn.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-slate-400">
                  Skip stays available. We will ask again the next time you start fresh without a saved setup.
                </div>
                <div className="flex items-center gap-3 self-end">
                  <Button variant="outline" onClick={step === 0 ? handleSkip : handleBack} className="border-white/12 bg-white/4 text-white hover:bg-white/10 hover:text-white">
                    {step === 0 ? "Skip" : (
                      <>
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </>
                    )}
                  </Button>
                  <Button onClick={handleNext} disabled={mutation.isPending} className="min-w-36">
                    {mutation.isPending ? "Saving..." : step === steps.length - 1 ? "Start training" : (
                      <>
                        Continue
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {mutation.isError && (
                <p className="mt-4 text-sm text-rose-300">
                  We could not save your setup right now. Try again or skip and we will reprompt later.
                </p>
              )}
            </div>
          </section>

          <aside className="grid gap-4 self-start lg:pt-14">
            <div className="rounded-[24px] border border-white/10 bg-white/5 p-5 backdrop-blur-lg">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">What changes</p>
              <div className="mt-4 space-y-4 text-sm text-slate-300">
                <div>
                  <p className="font-semibold text-white">Response calibration</p>
                  <p className="mt-1 leading-6 text-slate-400">The agent sets tone, pacing, and challenge level from your setup instead of guessing.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Feedback weighting</p>
                  <p className="mt-1 leading-6 text-slate-400">Meta feedback can emphasize the breakdown pattern you actually want to fix.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Home focus chips</p>
                  <p className="mt-1 leading-6 text-slate-400">Your chosen focus shows up before each scenario so the practice loop stays intentional.</p>
                </div>
              </div>
            </div>
            <div className="rounded-[24px] border border-primary/18 bg-primary/8 p-5 text-sm text-slate-200">
              <p className="font-semibold text-white">Assumption</p>
              <p className="mt-2 leading-6 text-slate-300">
                Skip is a web-session bypass only for now. If you refresh or sign back in without saving,
                the welcome flow appears again so we do not silently lose calibration.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <style>{`
        .welcome-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 0.65rem;
          border-radius: 9999px;
          background: linear-gradient(90deg, rgba(75, 85, 165, 0.6), rgba(53, 214, 255, 0.6));
          outline: none;
        }

        .welcome-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 1.15rem;
          height: 1.15rem;
          border-radius: 9999px;
          border: 2px solid rgba(255, 255, 255, 0.85);
          background: linear-gradient(135deg, #7380ff, #35d6ff);
          box-shadow: 0 0 0 8px rgba(87, 99, 255, 0.16);
          cursor: pointer;
        }

        .welcome-slider::-moz-range-thumb {
          width: 1.15rem;
          height: 1.15rem;
          border-radius: 9999px;
          border: 2px solid rgba(255, 255, 255, 0.85);
          background: linear-gradient(135deg, #7380ff, #35d6ff);
          box-shadow: 0 0 0 8px rgba(87, 99, 255, 0.16);
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
