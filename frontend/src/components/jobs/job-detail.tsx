import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileDown,
  Loader2,
  X,
} from "lucide-react";
import { type Job, type MatchResult, type PreparedApplication, boardLabel, sourceLabel } from "@/lib/types";
import { api, qs } from "@/lib/api";
import { formatDate, formatSalary, plainDescription, postedLabel, scoreColor } from "@/lib/format";
import { fileName, saveBlob } from "@/lib/download";
import { employmentTypeLabel } from "@/lib/employment-type";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ScoreBar } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/skeleton";
import { ApplyRoute } from "@/components/applications/apply-route";
import { PackDialog, type Pack } from "@/components/applications/pack-dialog";
import { AppliedMark, marksOnApply, type AppliedResult } from "./applied-mark";
import { useToast } from "@/context/toast";
import { useI18n } from "@/context/i18n";
import { cn } from "@/lib/utils";
import { JobTags, SourceBadge } from "./status-badge";

export function JobDetailDialog({
  job,
  onClose,
  onChanged,
  onAppliedChange,
  inline = false,
}: {
  job: Job | null;
  inline?: boolean;
  onClose: () => void;
  onChanged?: (job: Job) => void;
  /** Tick "I applied" on or off; the page owns the list state, this only reports. */
  onAppliedChange?: (job: Job, applied: boolean) => AppliedResult;
}) {
  const { toast } = useToast();
  const { t, tt, lang } = useI18n();
  const navigate = useNavigate();
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [matchError, setMatchError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingCv, setSavingCv] = useState(false);
  const [pack, setPack] = useState<Pack | null>(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    setMatch(null);
    setMatchError(false);
    if (!job?.id) return;
    // Opening another job must not let the previous response land on top of it.
    let current = true;
    let timer: number | undefined;
    const id = job.id;
    // The model's prose is written after the measured answer when it is not cached
    // yet, so look again shortly instead of making the panel wait on the provider.
    const load = (left: number, initial: boolean) => {
      api
        .get<MatchResult>(`/api/matches/${id}${qs({ lang })}`, { track: initial })
        .then((d) => {
          if (!current) return;
          setMatch(d);
          if (d.narrative_pending && left > 0) {
            timer = window.setTimeout(() => load(left - 1, false), 2500);
          }
        })
        .catch(() => {
          // A failed follow-up keeps the prose already on screen.
          if (!current || !initial) return;
          setMatch(null);
          setMatchError(true);
        });
    };
    load(3, true);
    return () => { current = false; clearTimeout(timer); };
    // Keyed on the id, not the object: saving a job hands back a new object for the
    // same ad, and refetching there would blank the score the moment it appeared.
  }, [job?.id, lang]);

  if (!job) return null;

  const toggleSave = async () => {
    setSaving(true);
    try {
      if (job.saved) {
        await api.delete(`/api/jobs/${job.id}/save`);
        toast(t("Removed from saved jobs"));
      } else {
        await api.post(`/api/jobs/${job.id}/save`);
        toast(t("Job saved"));
      }
      // The parent refetches this one job and feeds the fresh object back —
      // mutating `job` in place would edit the list's shared object.
      onChanged?.(job);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const openAssistant = () => {
    onClose();
    navigate(`/assistant?job=${job.id}`);
  };

  /** The clean CV for this ad — no pack and no tracker entry needed. */
  const downloadCv = async () => {
    const jobId = job.id;
    setSavingCv(true);
    try {
      const blob = await api.downloadPdf(`/api/assistant/cv/${jobId}/pdf${qs({ marked: false })}`);
      saveBlob(blob, fileName("CV", job.title, job.company));
      toast(t("CV PDF saved — the tailored copy, without the red marks"));
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSavingCv(false);
    }
  };

  /** Writes the five documents for this ad and shows them. Sending stays his own act. */
  const prepare = async () => {
    setPreparing(true);
    try {
      const res = await api.post<PreparedApplication>("/api/applications/prepare", { job_id: job.id });
      setPack({ job: res.application.job, applicationId: res.application.id, materials: res.materials });
      onChanged?.(job);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setPreparing(false);
    }
  };

  /** Opening the ad is applying to it, so the applied tick follows — unless the desk
   *  entry is already past that stage, where an interview is not something to tick off. */
  const checkApplied = () => {
    if (onAppliedChange && marksOnApply(job)) onAppliedChange(job, true);
  };
  const openAd = () => {
    window.open(job.url, "_blank", "noopener");
    checkApplied();
  };

  const content = (
    <>
      <div className="space-y-5">

        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge job={job} />
          {onAppliedChange && <AppliedMark job={job} onToggle={(applied) => onAppliedChange(job, applied)} />}
          {job.remote && <Badge variant="outline">{t("Remote")}</Badge>}
          <Badge variant="secondary">{employmentTypeLabel(job.employment_type, t, lang) || t("Type not specified")}</Badge>
          <Badge variant="secondary">{tt(job.experience_level) || t("Level not specified")}</Badge>
          {!job.is_active && (
            <Badge variant="warning">{t("No longer advertised by {board}", { board: boardLabel(job) })}</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {t("Salary")}
            </p>
            <p className="mt-1 truncate text-sm font-semibold">{formatSalary(job)}</p>
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {t("Source")}
            </p>
            <p className="mt-1 truncate text-sm font-semibold">{boardLabel(job)}</p>
            {job.publisher && job.publisher !== sourceLabel(job.source) && (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {t("via {source}", { source: sourceLabel(job.source) })}
              </p>
            )}
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {t("Posted")}
            </p>
            <p className="mt-1 truncate text-sm font-semibold">{postedLabel(job)}</p>
            {job.expiry_date && (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {t("Expires {date}", { date: formatDate(job.expiry_date) })}
              </p>
            )}
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {t("Location")}
            </p>
            <p className="mt-1 truncate text-sm font-semibold">{job.location || t("Not stated")}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{job.country || "—"}</p>
          </div>
        </div>

        <section>
          <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{t("Description")}</h3>
          <p className="mt-2 whitespace-pre-line break-words pe-1 text-sm leading-relaxed text-foreground/90 ">
            {plainDescription(job.description)}
          </p>
        </section>

        {job.skills?.length > 0 && (
          <section>
            <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{t("Skills")}</h3>
            <div className="mt-2">
              <JobTags job={job} limit={20} />
            </div>
          </section>
        )}

        <section className="rounded-xl border border-border/80 bg-muted/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {t("AI match estimate")}
            </h3>
            {match && (
              <span className={cn("text-2xl font-bold tabular-nums", scoreColor(match.score))}>
                {match.score}
                <span className="text-sm font-medium text-muted-foreground">/100</span>
              </span>
            )}
          </div>
          {match === null && matchError ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Match unavailable — the server could not score this job. Try again in a moment.")}
            </p>
          ) : match === null ? (
            <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="h-4 w-4" /> {t("Calculating…")}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <ScoreBar value={match.score} />
              <p className="text-[11px] text-muted-foreground">
                {t("Estimate based on your profile — not a guarantee.")}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {match.matched_skills?.length > 0 && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
                      {t("You have")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                      {match.matched_skills.join(", ")}
                    </p>
                  </div>
                )}
                {match.missing_skills?.length > 0 && (
                  <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-red-700 dark:text-red-400">
                      {t("Missing / weak")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                      {match.missing_skills.join(", ")}
                    </p>
                  </div>
                )}
              </div>
              {match.why_match && (
                <p className="text-xs leading-relaxed text-muted-foreground">{match.why_match}</p>
              )}
              {match.hard_gap && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-xs leading-relaxed text-red-700 dark:text-red-400">
                  {match.hard_gap}
                </p>
              )}
            </div>
          )}
        </section>

        <ApplyRoute job={job} onApply={checkApplied} />

        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-5">
          <Button onClick={prepare} disabled={preparing}>
            <FileText className="h-4 w-4" /> {preparing ? t("Writing your pack…") : t("Prepare the application pack")}
          </Button>
          <Button variant="outline" onClick={downloadCv} disabled={savingCv}>
            {savingCv ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {t("Download CV PDF")}
          </Button>
          {job.url && (
            <Button variant="outline" onClick={openAd}>
              {t("Open this ad")} <ExternalLink className="h-4 w-4" />
            </Button>
          )}
          <Button variant="outline" onClick={openAssistant}>
            <Bookmark className="h-4 w-4" /> {t("One document in Assistant")}
          </Button>
          <Button variant={job.saved ? "secondary" : "outline"} onClick={toggleSave} disabled={saving}>
            {job.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {job.saved ? t("Saved") : t("Save")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            <X className="h-4 w-4" /> {t("Close")}
          </Button>
        </div>
      </div>

      <PackDialog pack={pack} onClose={() => setPack(null)} onChanged={() => onChanged?.(job)} onApplied={checkApplied} />
    </>
  );
  const description = `${job.company} · ${job.location}${job.country && job.country !== job.location ? ", " + job.country : ""}`;
  return inline ? (
    <section className="min-w-0 rounded-xl border bg-card p-5 shadow-soft">
      <div className="mb-5 flex items-start justify-between gap-3 border-b pb-4">
        <div className="min-w-0"><h2 className="break-words text-xl font-semibold">{job.title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("Close")}><X className="h-4 w-4" /></Button>
      </div>{content}
    </section>
  ) : <Dialog open={!!job} onClose={onClose} wide title={job.title} description={description}>{content}</Dialog>;
}
