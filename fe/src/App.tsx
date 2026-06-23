import { useEffect, useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import { CaptureActivityBridge } from "./components/capture/CaptureActivityBridge";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import type { AppView } from "./constants";
import { CaptureSessionProvider } from "./context/CaptureSessionContext";
import { LiveStreamActivityProvider, useLiveStreamActivityOptional } from "./context/LiveStreamActivityContext";
import { useFeatureAccess } from "./context/FeatureAccessContext";
import { useIsMobile } from "./hooks/useIsMobile";
import { LoginPage } from "./pages/LoginPage";
import { MyAudiosPage } from "./pages/MyAudiosPage";
import { NewAudioPage } from "./pages/NewAudioPage";
import { AudioDetailPage } from "./pages/AudioDetailPage";
import { LiveStreamPage } from "./pages/LiveStreamPage";
import { ProfilePage } from "./pages/ProfilePage";
import type { JobListItem } from "./types";
import "./styles.css";

function AppRoutes({
  view,
  navigate,
  selectedJob,
  setSelectedJob,
}: {
  view: AppView;
  navigate: (v: AppView) => void;
  selectedJob: JobListItem | null;
  setSelectedJob: (job: JobListItem | null) => void;
}) {
  const live = useLiveStreamActivityOptional();
  const keepLiveMounted =
    view === "live-stream" ||
    Boolean(live?.activity.isStreaming || live?.activity.isUploading);

  const openDetail = (job: JobListItem) => {
    setSelectedJob(job);
    navigate("detail");
  };

  return (
    <>
      {view === "library" && (
        <MyAudiosPage onNew={() => navigate("new-audio")} onOpen={openDetail} />
      )}
      {view === "new-audio" && (
        <NewAudioPage
          onBack={() => navigate("library")}
          onComplete={(jobId, meta) => {
            setSelectedJob({
              jobId,
              fileName: meta.fileName,
              language: meta.language,
              status: "PROCESSING_TRANSCRIPTION",
              createdAt: new Date().toISOString(),
            });
            navigate("detail");
          }}
        />
      )}
      {view === "detail" && selectedJob && (
        <AudioDetailPage job={selectedJob} onBack={() => navigate("library")} onDeleted={() => navigate("library")} />
      )}
      {view === "profile" && <ProfilePage onBack={() => navigate("library")} />}
      {keepLiveMounted && (
        <div
          className={view === "live-stream" ? undefined : "capture-keep-alive-hidden"}
          aria-hidden={view !== "live-stream"}
        >
          <LiveStreamPage onBack={() => navigate("library")} />
        </div>
      )}
    </>
  );
}

export default function App() {
  const { ready, user, config, signingIn } = useAuth();
  const { liveStream } = useFeatureAccess();
  const mobile = useIsMobile();
  const [view, setView] = useState<AppView>(() => (mobile ? "new-audio" : "library"));
  const [selectedJob, setSelectedJob] = useState<JobListItem | null>(null);

  useEffect(() => {
    if (view === "live-stream" && !liveStream.enabled) setView("library");
  }, [view, liveStream.enabled]);

  if (!ready || signingIn) {
    return (
      <div className="login-v2">
        <p className="hint" style={{ margin: "auto", padding: "2rem" }}>
          Signing in…
        </p>
      </div>
    );
  }
  if (config?.enabled && !user) return <LoginPage />;

  const navigate = (v: AppView) => {
    if (v === "library") setSelectedJob(null);
    setView(v);
  };

  return (
    <LiveStreamActivityProvider>
      <CaptureSessionProvider
        onUploadComplete={(jobId, meta) => {
          setSelectedJob({
            jobId,
            fileName: meta.fileName,
            language: meta.language,
            status: "PROCESSING_TRANSCRIPTION",
            createdAt: new Date().toISOString(),
          });
          setView("detail");
        }}
      >
        <CaptureActivityBridge onNavigate={navigate} />
        <DashboardLayout view={view} onNavigate={navigate}>
          <AppRoutes
            view={view}
            navigate={navigate}
            selectedJob={selectedJob}
            setSelectedJob={setSelectedJob}
          />
        </DashboardLayout>
      </CaptureSessionProvider>
    </LiveStreamActivityProvider>
  );
}
