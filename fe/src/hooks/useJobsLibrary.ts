import { useCallback, useEffect, useState } from "react";
import { getJobStatus, listJobs } from "../api/client";
import type { JobListItem } from "../types";
import { PROCESSING_STATUSES } from "../utils/helpers";

const POLL_MS = 5000;

export function useJobsLibrary() {
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const r = await listJobs();
      setJobs(r.jobs.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const hasProcessing = jobs.some((j) => PROCESSING_STATUSES.has(j.status));
    if (!hasProcessing) return;
    const id = setInterval(async () => {
      try {
        const r = await listJobs();
        setJobs(r.jobs.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")));
      } catch {
        /* ignore poll errors */
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [jobs]);

  const stats = {
    total: jobs.length,
    ready: jobs.filter((j) => j.status === "TRANSCRIPT_READY" || j.status === "MOM_READY").length,
    processing: jobs.filter((j) => PROCESSING_STATUSES.has(j.status)).length,
    failed: jobs.filter((j) => j.status === "FAILED").length,
  };

  return { jobs, loading, error, refresh, stats };
}

export async function fetchJobSnapshot(jobId: string) {
  return getJobStatus(jobId);
}
