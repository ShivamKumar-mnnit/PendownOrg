import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";
import RequireAuth from "./components/RequireAuth";
import { Head, Page } from "./components/ui";
import { usePageSEO } from "./lib/seo";
import Home from "./pages/Home";
import { isGovHost } from "./lib/govExams";

// Every page except the home page loads on demand, so the first visit downloads only what the
// home page needs (mobile PageSpeed). Public pages also have pre-built HTML (scripts/prerender.mjs).
const Book = lazy(() => import("./pages/Book"));
const Colleges = lazy(() => import("./pages/Colleges"));
const Admin = lazy(() => import("./pages/Admin"));
const Compiler = lazy(() => import("./pages/Compiler"));
const Mentors = lazy(() => import("./pages/Mentors"));
const Companies = lazy(() => import("./pages/Companies"));
const CompanyDetail = lazy(() => import("./pages/CompanyDetail"));
const Courses = lazy(() => import("./pages/Courses"));
const Placement = lazy(() => import("./pages/Placement"));
const Problems = lazy(() => import("./pages/Problems"));
const Problem = lazy(() => import("./pages/Problem"));
const JoinBatch = lazy(() => import("./pages/JoinBatch"));
const Prepare = lazy(() => import("./pages/Prepare"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Assessments = lazy(() => import("./pages/assessments/List"));
const AssessmentDetail = lazy(() => import("./pages/assessments/Detail"));
const AssessmentDashboard = lazy(() => import("./pages/assessments/Dashboard"));
const AssessmentBuilder = lazy(() => import("./pages/assessments/Builder"));
const AssessmentManage = lazy(() => import("./pages/assessments/Manage"));
const AssessmentTake = lazy(() => import("./pages/assessments/Take"));
const TestAttempt = lazy(() => import("./pages/TestAttempt"));
const Mentor = lazy(() => import("./pages/Mentor"));
const Talks = lazy(() => import("./pages/Talks"));
const Faq = lazy(() => import("./pages/Faq"));
const About = lazy(() => import("./pages/About"));
const Junior = lazy(() => import("./pages/Junior"));
const GovtExams = lazy(() => import("./pages/GovtExams"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const EventDetail = lazy(() => import("./pages/EventDetail"));

// Loaded on demand: only students taking a server-hosted test need it.
const Assessment = lazy(() => import("./pages/Assessment"));
const Account = lazy(() => import("./pages/Account"));
const Lesson = lazy(() => import("./pages/Lesson"));
const Login = lazy(() => import("./pages/Login"));
const CodevitaHub = lazy(() => import("./pages/codevita/Hub"));
const CodevitaArena = lazy(() => import("./pages/codevita/Arena"));
const CodevitaReport = lazy(() => import("./pages/codevita/Report"));
const CodevitaLesson = lazy(() => import("./pages/codevita/LessonPage"));
const CodevitaMock = lazy(() => import("./pages/codevita/MockPage"));
const AuthCallback = lazy(() => import("./pages/Login").then((m) => ({ default: m.AuthCallback })));

const lazyPage = (el) => <Suspense fallback={<Page narrow={620}><p className="note">Loading…</p></Page>}>{el}</Suspense>;

function NotFound() {
  // Served with HTTP 200 by the SPA fallback, so tell search engines not to index it.
  usePageSEO({ title: "Page not found", description: "This page doesn't exist on Anobyt.", path: "/404", noindex: true });
  return (
    <Page narrow={520}>
      <Head title="Page not found">That page doesn't exist.</Head>
      <Link className="btn" to="/">
        Back to home
      </Link>
    </Page>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          {/* gov.anobyt.in opens straight on the government exam page. */}
          <Route path="/" element={isGovHost() ? lazyPage(<GovtExams />) : <Home />} />
          <Route path="/book" element={lazyPage(<Book />)} />
          <Route path="/colleges" element={lazyPage(<Colleges />)} />
          <Route path="/compiler" element={lazyPage(<Compiler />)} />
          <Route path="/admin" element={lazyPage(<Admin />)} />
          <Route path="/mentors" element={lazyPage(<Mentors />)} />
          <Route path="/companies" element={lazyPage(<Companies />)} />
          <Route path="/companies/:id" element={lazyPage(<CompanyDetail />)} />
          <Route path="/courses" element={lazyPage(<Courses />)} />
          <Route path="/courses/:id" element={lazyPage(<CourseDetail />)} />
          <Route path="/courses/:id/learn/:lessonId" element={lazyPage(<Lesson />)} />
          <Route path="/account" element={<RequireAuth>{lazyPage(<Account />)}</RequireAuth>} />
          {/* Links from emails of the old sign-in system. */}
          <Route path="/verify-email" element={<Navigate to="/login" replace />} />
          <Route path="/reset-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/placement" element={lazyPage(<Placement />)} />
          <Route path="/assessments" element={lazyPage(<Assessments />)} />
          <Route path="/assessments/dashboard" element={<RequireAuth admin>{lazyPage(<AssessmentDashboard />)}</RequireAuth>} />
          <Route path="/assessments/new" element={<RequireAuth admin>{lazyPage(<AssessmentBuilder />)}</RequireAuth>} />
          <Route path="/assessments/:id" element={lazyPage(<AssessmentDetail />)} />
          <Route path="/assessments/:id/build" element={<RequireAuth admin>{lazyPage(<AssessmentBuilder />)}</RequireAuth>} />
          <Route path="/assessments/:id/manage" element={<RequireAuth admin>{lazyPage(<AssessmentManage />)}</RequireAuth>} />
          <Route path="/assessment" element={<Navigate to="/assessments" replace />} />
          {/* The older server-hosted tests (admin area, TestsAdmin). */}
          <Route
            path="/assessment/:id"
            element={
              <Suspense fallback={<Page narrow={620}><p className="note">Loading the test…</p></Page>}>
                <Assessment />
              </Suspense>
            }
          />
          <Route path="/prepare" element={lazyPage(<Prepare />)} />
          <Route path="/pricing" element={lazyPage(<Pricing />)} />
          {/* Mock tests became assessments; old attempts and results still open. */}
          <Route path="/tests" element={<Navigate to="/assessments" replace />} />
          <Route path="/tests/:id" element={lazyPage(<TestAttempt />)} />
          <Route path="/tests/result/:attemptId" element={lazyPage(<TestAttempt resultOnly />)} />
          <Route path="/mentor" element={lazyPage(<Mentor />)} />
          {/* Pages that moved when the site switched to data.anobyt.in. */}
          <Route path="/premium" element={<Navigate to="/pricing" replace />} />
          <Route path="/practice" element={<Navigate to="/assessments" replace />} />
          <Route path="/problems/*" element={<Navigate to="/problems" replace />} />
          <Route path="/trainer" element={<Navigate to="/admin" replace />} />
          <Route path="/workspace" element={<Navigate to="/admin" replace />} />
          <Route path="/college" element={<Navigate to="/colleges" replace />} />
          <Route path="/problems" element={lazyPage(<Problems />)} />
          <Route path="/problem/:id" element={lazyPage(<Problem />)} />
          <Route path="/join-batch/:code" element={lazyPage(<JoinBatch />)} />
          {/* The dashboard became the account page. */}
          <Route path="/dashboard" element={<Navigate to="/account" replace />} />
          <Route path="/talks" element={lazyPage(<Talks />)} />
          <Route path="/talks/:id" element={lazyPage(<EventDetail />)} />
          <Route path="/faq" element={lazyPage(<Faq />)} />
          <Route path="/about" element={lazyPage(<About />)} />
          <Route path="/junior" element={lazyPage(<Junior />)} />
          <Route path="/government-exams" element={lazyPage(<GovtExams />)} />
          <Route path="/courses/tcs-codevita" element={lazyPage(<CodevitaHub />)} />
          <Route path="/courses/tcs-codevita/report/:sid" element={lazyPage(<CodevitaReport />)} />
          <Route path="/courses/tcs-codevita/learn/:id" element={lazyPage(<CodevitaLesson />)} />
          <Route path="/courses/tcs-codevita/mock/:id" element={lazyPage(<CodevitaMock />)} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Sign-in pages have their own split-screen layout, without the site header and footer. */}
        <Route path="/login" element={lazyPage(<Login />)} />
        <Route path="/signup" element={lazyPage(<Login mode="signup" />)} />
        <Route path="/forgot-password" element={lazyPage(<Login mode="forgot" />)} />
        <Route path="/auth/callback" element={lazyPage(<AuthCallback />)} />
        {/* Taking an assessment: full screen, without the site header, footer and popups. */}
        <Route path="/assessments/:id/take" element={<ErrorBoundary><RequireAuth>{lazyPage(<AssessmentTake />)}</RequireAuth></ErrorBoundary>} />
        {/* The coding round fills the screen, without the site header and footer. */}
        <Route path="/courses/tcs-codevita/solve/:id" element={<ErrorBoundary>{lazyPage(<CodevitaArena />)}</ErrorBoundary>} />
      </Routes>
    </BrowserRouter>
  );
}
