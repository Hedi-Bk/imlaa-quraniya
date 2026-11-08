import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AppProvider } from "@/stores/AppStore";
import Layout from "@/components/layout/Layout";
import ErrorBoundary from "@/components/features/ErrorBoundary";
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Students = lazy(() => import("@/pages/Students"));
const Attendance = lazy(() => import("@/pages/Attendance"));
const Program = lazy(() => import("@/pages/Program"));
const Evaluations = lazy(() => import("@/pages/Evaluations"));
const Competitions = lazy(() => import("@/pages/Competitions"));
const Reports = lazy(() => import("@/pages/Reports"));
const Settings = lazy(() => import("@/pages/Settings"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const Parent = lazy(() => import("@/pages/Parent"));
const Welcome = lazy(() => import("@/pages/Welcome"));
const NotFound = lazy(() => import("@/pages/NotFound"));
export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div className="empty-state" role="status">
                جارٍ تحميل الحلقة...
              </div>
            }
          >
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/welcome" element={<Welcome />} />
                <Route path="/students" element={<Students />} />
                <Route path="/attendance" element={<Attendance />} />
                <Route path="/program" element={<Program />} />
                <Route path="/evaluations" element={<Evaluations />} />
                <Route path="/competitions" element={<Competitions />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/parent" element={<Parent />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
          <Toaster
            dir="rtl"
            position="top-left"
            richColors
            closeButton
            toastOptions={{
              style: { fontFamily: "Tajawal, sans-serif", fontSize: 16 },
            }}
          />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
