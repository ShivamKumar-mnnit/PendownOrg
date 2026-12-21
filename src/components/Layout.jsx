import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";
import PlacementAssist from "./PlacementAssist";
import InterviewPopup from "./InterviewPopup";
import PromoPopup from "./codevita/PromoPopup";
import StudyBackground from "./StudyBackground";
import { useReveal } from "../lib/useReveal";
import ErrorBoundary from "./ErrorBoundary";
import { isGovHost } from "../lib/govExams";

// Tool pages where the floating promo/chat buttons would sit on top of the
// editor and its output.
const NO_FLOATERS = ["/compiler", "/problem", "/assessment", "/assessments", "/admin", "/mentor", "/account", "/courses/tcs-codevita"];

export default function Layout() {
  const { pathname } = useLocation();
  // Also hidden on course and event pages, where they would cover the unlock and registration forms.
  const showFloaters =
    !NO_FLOATERS.some((p) => pathname === p || pathname.startsWith(p + "/")) && !/^\/(courses|talks|tests)\/./.test(pathname);
  // Anobyt Junior (schools) and the government exam page (colleges) are not for
  // placement-seeking students, so the placement promos stay off them.
  const forSchools = pathname === "/junior" || pathname === "/government-exams" || (isGovHost() && pathname === "/");
  // Assessments, account and admin are plain: no notebook background, cards over the full width.
  const plain = /^\/(assessments|account|admin)(\/|$)/.test(pathname);
  useReveal(pathname);

  return (
    <div className={`min-h-screen flex flex-col text-(--color-fg)${plain ? " as-plain" : ""}`}>
      {!plain && <StudyBackground />}

      <Navbar />
      <main className="flex-1">
        <ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>
      </main>
      <Footer />
      {showFloaters && !forSchools && <PlacementAssist />}
      {showFloaters && <WhatsAppButton />}
      {!forSchools && <PromoPopup />}
      {!forSchools && <InterviewPopup />}
    </div>
  );
}
