import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { OnboardingProvider } from "@/contexts/OnboardingContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppLayout } from "@/components/AppLayout";
import LoginPage from "@/pages/LoginPage";
import ScenariosPage from "@/pages/ScenariosPage";
import ChatPage from "@/pages/ChatPage";
import FeedbackPage from "@/pages/FeedbackPage";
import PaywallPage from "@/pages/PaywallPage";
import WelcomePage from "@/pages/WelcomePage";
import DashboardPage from "@/pages/DashboardPage";
import ExperimentDashboard from "@/pages/dashboard/ExperimentDashboard";
import "@/lib/auth-fetch";
import { initAnalytics } from "@/lib/analytics";
import "@/index.css";

initAnalytics();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <OnboardingProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/pricing" element={<PaywallPage />} />
                <Route
                  path="/welcome"
                  element={
                    <ProtectedRoute allowOnboardingIncomplete>
                      <WelcomePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout>
                        <ScenariosPage />
                      </AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/session/:scenarioId"
                  element={
                    <ProtectedRoute>
                      <ChatPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/feedback"
                  element={
                    <ProtectedRoute>
                      <AppLayout>
                        <FeedbackPage />
                      </AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <AppLayout>
                        <DashboardPage />
                      </AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/experiments"
                  element={
                    <ProtectedRoute>
                      <AppLayout>
                        <ExperimentDashboard />
                      </AppLayout>
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </OnboardingProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>
);
