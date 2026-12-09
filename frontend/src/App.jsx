import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import FloatingHelpButton from "./components/FloatingHelpButton";
import ManageUsers from "./cms/pages/ManageUsers";
import ManagePage from "./cms/pages/ManagePage";
import ManageMessages from "./cms/pages/ManageMessages";
import WriteGate from "./cms/components/WriteGate";
import CmsPageContent from "./components/CmsPageContent";
// Public Pages
import Home from "./pages/Home";
import AboutUs from "./pages/AboutUs";
import WhatWeDo from "./pages/WhatWeDo";
import Publications from "./pages/Publications";
import Contact from "./pages/Contact";
import Portal from "./pages/Portal";
import Dashboard from "./pages/Dashboard";
import Assessments from "./pages/Assessments";
import Submit from "./pages/Submit";
import Track from "./pages/Track";
import Clearance from "./pages/Clearance";
import Sanctions from "./pages/Sanctions";
import OpenData from "./pages/OpenData";
import Engagement from "./pages/Engagement";
import ReviewPanel from "./pages/ReviewPanel";
import Whistleblower from "./pages/Whistleblower";
import Faq from "./pages/Faq";
import Forms from "./pages/Forms";
import Placeholder from "./pages/Placeholder";
import ManageHomepage from "./cms/pages/ManageHomepage";
// CMS Pages
import CMSLayout from "./cms/components/CMSLayout";
import CMSLogin from "./cms/pages/Login";
import CMSDashboard from "./cms/pages/Dashboard";
import ManagePublications from "./cms/pages/ManagePublications";
import ManageSanctions from "./cms/pages/ManageSanctions";
import { CmsAuthProvider, RequireCmsAuth } from "./cms/auth/CmsAuth";

// Shows what an editor published for this page in the CMS (if anything), then the page itself.
function CmsPage({ slug, children }) {
  return (
    <>
      <CmsPageContent slug={slug} />
      {children}
    </>
  );
}

function Layout() {
  const location = useLocation();

  const isPortal = location.pathname === "/portal";
  const isDashboard = location.pathname.startsWith("/dashboard");
  const isCMS = location.pathname.startsWith("/cms");

  // --- CMS LAYOUT (Completely separate from public website) ---
  if (isCMS) {
    return (
      <CmsAuthProvider>
        <Routes>
          <Route path="/cms/login/*" element={<CMSLogin />} />
          <Route path="/cms" element={<RequireCmsAuth><CMSLayout /></RequireCmsAuth>}>
            <Route index element={<Navigate to="/cms/dashboard" replace />} />
            <Route path="dashboard" element={<CMSDashboard />} />
            <Route path="homepage" element={<ManageHomepage />} />
            <Route path="pages" element={<ManagePage />} />
            <Route path="pages/:slug" element={<ManagePage />} />
            <Route path="publications" element={<WriteGate><ManagePublications /></WriteGate>} />
            <Route path="sanctions" element={<WriteGate><ManageSanctions /></WriteGate>} />
            <Route path="messages" element={<ManageMessages />} />
            <Route path="users" element={<ManageUsers />} />
          </Route>
        </Routes>
      </CmsAuthProvider>
    );
  }

  // --- PUBLIC WEBSITE LAYOUT ---
  return (
    <div style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", minHeight: "100vh" }}>

      {!isPortal && !isDashboard && !isCMS && <Navbar />}

      <div style={{ flex: 1 }}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<CmsPage slug="about"><AboutUs /></CmsPage>} />

          {/* REDIRECT: /mandate now goes to /about */}
          <Route path="/mandate" element={<Navigate to="/about" replace />} />

          <Route path="/what-we-do" element={<CmsPage slug="what-we-do"><WhatWeDo /></CmsPage>} />
          <Route path="/publications" element={<CmsPage slug="publications"><Publications /></CmsPage>} />

          {/* REDIRECT: /news now goes to /publications */}
          <Route path="/news" element={<Navigate to="/publications" replace />} />

          <Route path="/contact" element={<CmsPage slug="contact"><Contact /></CmsPage>} />
          <Route path="/faq" element={<CmsPage slug="faq"><Faq /></CmsPage>} />
          <Route path="/forms" element={<CmsPage slug="forms"><Forms /></CmsPage>} />

          {/* Public Submission, Tracking, Clearance, Sanctions, Open Data & Engagement Routes */}
          <Route path="/submit" element={<CmsPage slug="submit"><Submit /></CmsPage>} />
          <Route path="/track" element={<CmsPage slug="track"><Track /></CmsPage>} />
          <Route path="/clearance" element={<CmsPage slug="clearance"><Clearance /></CmsPage>} />
          <Route path="/sanctions" element={<CmsPage slug="sanctions"><Sanctions /></CmsPage>} />
          <Route path="/open-data" element={<CmsPage slug="open-data"><OpenData /></CmsPage>} />
          <Route path="/engagement" element={<CmsPage slug="engagement"><Engagement /></CmsPage>} />
          <Route path="/review-panel" element={<CmsPage slug="review-panel"><ReviewPanel /></CmsPage>} />
          <Route path="/whistleblower" element={<CmsPage slug="whistleblower"><Whistleblower /></CmsPage>} />

          {/* Secure Portal Routes */}
          <Route path="/portal" element={<Portal />} />

          {/* Internal Dashboard Routes */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/assessments" element={<Assessments />} />

          {/* Fallback */}
          <Route path="*" element={<Placeholder />} />
        </Routes>
      </div>

      {!isPortal && !isDashboard && !isCMS && <Footer />}
      {!isPortal && !isDashboard && !isCMS && <ScrollToTop />}
      {!isPortal && !isDashboard && !isCMS && <FloatingHelpButton />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}
