import { useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import type { AppView } from "./constants";
import { useIsMobile } from "./hooks/useIsMobile";
import { LoginPage } from "./pages/LoginPage";
import { MyAudiosPage } from "./pages/MyAudiosPage";
import { NewAudioPage } from "./pages/NewAudioPage";
import { AudioDetailPage } from "./pages/AudioDetailPage";
import type { JobListItem } from "./types";
import "./styles.css";

export default function App() {
  const { ready, user, config, signingIn } = useAuth();
  const mobile = useIsMobile();
  const [view, setView] = useState<AppView>(() => (mobile ? "new-audio" : "library"));
  const [selectedJob, setSelectedJob] = useState<JobListItem | null>(null);

  if (!ready || signingIn) return <div className="login-v2"><p className="hint" style={{ margin: "auto", padding: "2rem" }}>Signing in…</p></div>;
  if (config?.enabled && !user) return <LoginPage />;

  const openDetail = (job: JobListItem) => {
    setSelectedJob(job);
    setView("detail");
  };

  const navigate = (v: AppView) => {
    if (v === "library") setSelectedJob(null);
    setView(v);
  };

  return (
    <DashboardLayout view={view} onNavigate={navigate}>
      {view === "library" && (
        <MyAudiosPage onNew={() => setView("new-audio")} onOpen={openDetail} />
      )}
      {view === "new-audio" && (
        <NewAudioPage
          onBack={() => setView("library")}
          onComplete={(jobId, meta) => {
            setSelectedJob({
              jobId,
              fileName: meta.fileName,
              language: meta.language,
              status: "PROCESSING_TRANSCRIPTION",
              createdAt: new Date().toISOString(),
            });
            setView("detail");
          }}
        />
      )}
      {view === "detail" && selectedJob && (
        <AudioDetailPage job={selectedJob} onBack={() => navigate("library")} onDeleted={() => navigate("library")} />
      )}
    </DashboardLayout>
  );
}
