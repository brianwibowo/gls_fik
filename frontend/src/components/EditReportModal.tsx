'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Trash2, X } from 'lucide-react';
import { apiDeleteAthleteReport, apiUpdateAthleteReport } from '@/lib/api';
import type { AthleteReport, AthleteReportItem, ReportItemStatus } from '@/lib/types';
import { englishCategoryName, videoLevelLabel } from '@/lib/video-level';
import { assessmentScore, itemPoints } from '@/lib/assessment';

interface EditReportModalProps {
  report: AthleteReport;
  recentClubs?: string[];
  recentRegions?: string[];
  onClose: () => void;
  onUpdated: (updated: AthleteReport) => void;
  onDeleted: (reportId: string) => void;
}

interface EditDraft {
  athleteName: string;
  club: string;
  region: string;
  items: AthleteReportItem[];
}

function capitalizeWords(value: string): string {
  return value.replace(/(^|\s)([a-z\u00e0-\u00ff])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

function makeDraft(report: AthleteReport): EditDraft {
  return {
    athleteName: report.athleteName,
    club: report.club,
    region: report.region,
    items: report.items.map((item) => ({
      id: item.id,
      name: item.name,
      points: item.points,
      status: item.status === 'understood' ? 'understood' : 'pending',
      note: item.note || '',
    })),
  };
}

export function EditReportModal({
  report,
  recentClubs = [],
  recentRegions = [],
  onClose,
  onUpdated,
  onDeleted,
}: EditReportModalProps) {
  const modalId = useId();
  const initialDraft = useMemo(() => makeDraft(report), [report]);
  const initialSnapshot = useMemo(() => JSON.stringify(initialDraft), [initialDraft]);

  const [draft, setDraft] = useState<EditDraft>(initialDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const isDirty = useMemo(() => JSON.stringify(draft) !== initialSnapshot, [draft, initialSnapshot]);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || busy) return;
      event.preventDefault();
      if (confirmDiscard) {
        setConfirmDiscard(false);
      } else if (confirmDelete) {
        setConfirmDelete(false);
      } else if (isDirty) {
        setConfirmDiscard(true);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, confirmDelete, confirmDiscard, isDirty, onClose]);

  function requestClose() {
    if (busy) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function updateItem(id: string, patch: Partial<Pick<AthleteReportItem, 'status' | 'note'>>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    const athleteName = capitalizeWords(draft.athleteName.trim());
    const club = capitalizeWords(draft.club.trim());
    const region = capitalizeWords(draft.region.trim());

    if (!athleteName || !club || !region) {
      setError('Nama atlet, klub, dan daerah wajib diisi.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const updated = await apiUpdateAthleteReport(report.id, {
        athleteName,
        club,
        region,
        items: draft.items.map((item) => ({
          ...item,
          note: item.note.trim(),
        })),
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui report atlet.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await apiDeleteAthleteReport(report.id);
      onDeleted(report.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus report atlet.');
    } finally {
      setBusy(false);
    }
  }

  const total = draft.items.length;
  const mastered = draft.items.filter((item) => item.status === 'understood').length;
  const score = assessmentScore(draft.items);
  const percentage = Math.round(score.percentage);
  const earnedPoint = score.earned.toFixed(2).replace('.', ',');
  const maximumPoint = score.maximum.toFixed(2).replace('.', ',');
  const categoryLabel = englishCategoryName(report.categoryId, report.categoryName) || report.categoryName;
  const levelLabel = report.videoLevel ? videoLevelLabel(report.videoLevel) : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${modalId}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[22px] border border-white/12 bg-[#111315] text-white shadow-2xl">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id={`${modalId}-title`} className="text-lg font-semibold tracking-tight text-white">
                Edit Hasil Penilaian
              </h2>
              {isDirty && (
                <span className="rounded-full border border-amber-400/30 bg-amber-400/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                  Belum disimpan
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {categoryLabel}
              {levelLabel ? ` · ${levelLabel}` : ''} · {mastered}/{total} dikuasai ({percentage}% · {earnedPoint} / {maximumPoint} Point)
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Tutup modal edit"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Body */}
        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
                {error}
              </div>
            )}

            {confirmDiscard && (
              <div role="alert" className="rounded-xl border border-amber-400/35 bg-amber-400/10 p-4">
                <p className="text-xs font-medium text-amber-100">
                  Ada perubahan yang belum disimpan. Yakin ingin menutup dan membuang perubahan ini?
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-9 rounded-lg bg-amber-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-200"
                  >
                    Buang perubahan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="min-h-9 rounded-lg bg-white/10 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/15"
                  >
                    Lanjut mengedit
                  </button>
                </div>
              </div>
            )}

            {/* Identity Inputs */}
            <div className="space-y-4">
              <div>
                <label htmlFor={`${modalId}-name`} className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Nama Atlet
                </label>
                <input
                  ref={nameInputRef}
                  id={`${modalId}-name`}
                  type="text"
                  required
                  maxLength={128}
                  disabled={busy}
                  value={draft.athleteName}
                  onChange={(event) => setDraft({ ...draft, athleteName: capitalizeWords(event.target.value) })}
                  className="min-h-11 w-full rounded-xl border border-white/12 bg-[#181b1f] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${modalId}-club`} className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Klub
                  </label>
                  <input
                    id={`${modalId}-club`}
                    type="text"
                    required
                    maxLength={128}
                    disabled={busy}
                    list={`${modalId}-clubs`}
                    value={draft.club}
                    onChange={(event) => setDraft({ ...draft, club: capitalizeWords(event.target.value) })}
                    className="min-h-11 w-full rounded-xl border border-white/12 bg-[#181b1f] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
                  />
                  {recentClubs.length > 0 && (
                    <datalist id={`${modalId}-clubs`}>
                      {recentClubs.map((club) => (
                        <option key={club} value={club} />
                      ))}
                    </datalist>
                  )}
                </div>

                <div>
                  <label htmlFor={`${modalId}-region`} className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Daerah
                  </label>
                  <input
                    id={`${modalId}-region`}
                    type="text"
                    required
                    maxLength={128}
                    disabled={busy}
                    list={`${modalId}-regions`}
                    value={draft.region}
                    onChange={(event) => setDraft({ ...draft, region: capitalizeWords(event.target.value) })}
                    className="min-h-11 w-full rounded-xl border border-white/12 bg-[#181b1f] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
                  />
                  {recentRegions.length > 0 && (
                    <datalist id={`${modalId}-regions`}>
                      {recentRegions.map((region) => (
                        <option key={region} value={region} />
                      ))}
                    </datalist>
                  )}
                </div>
              </div>
            </div>

            {/* Checklist Items */}
            <div>
              <p className="mb-2.5 text-xs font-medium text-zinc-400">Checklist Penguasaan Keterampilan</p>
              {draft.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/12 px-4 py-5 text-center text-xs text-zinc-400">
                  Belum ada item checklist pada materi ini.
                </p>
              ) : (
              <div className="space-y-2.5">
                {draft.items.map((item, idx) => {
                  const isMastered = item.status === 'understood';
                  const itemMaxPoint = itemPoints(item, total);
                  const pointLabel = isMastered
                    ? `${itemMaxPoint.toFixed(2).replace('.', ',')} / ${itemMaxPoint.toFixed(2).replace('.', ',')} point`
                    : `0,00 / ${itemMaxPoint.toFixed(2).replace('.', ',')} point`;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isMastered
                          ? 'border-white/25 bg-[#1b201c]'
                          : 'border-white/10 bg-[#16191d]'
                      }`}
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              isMastered ? 'bg-white text-[#111315]' : 'border border-white/20 text-zinc-400'
                            }`}
                          >
                            {isMastered ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <span className="block text-sm font-medium text-white">{item.name}</span>
                            <span className={`block text-[11px] font-semibold tabular-nums ${isMastered ? 'text-[#c1ff72]' : 'text-zinc-400'}`}>
                              {pointLabel}
                            </span>
                          </div>
                        </div>

                        <div className="relative shrink-0 sm:w-44">
                          <select
                            aria-label={`Status ${item.name}`}
                            disabled={busy}
                            value={item.status}
                            onChange={(event) => updateItem(item.id, { status: event.target.value as ReportItemStatus })}
                            className="min-h-10 w-full appearance-none rounded-lg border border-white/15 bg-[#111315] py-2 pl-3 pr-9 text-xs font-medium text-white focus:border-white/40 focus:outline-none"
                          >
                            <option value="pending">Belum dikuasai</option>
                            <option value="understood">Sudah dikuasai</option>
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                        </div>
                      </div>

                      <input
                        type="text"
                        disabled={busy}
                        maxLength={2000}
                        value={item.note}
                        placeholder="Catatan teknik (opsional)"
                        onChange={(event) => updateItem(item.id, { note: event.target.value })}
                        className="mt-2.5 min-h-9 w-full rounded-lg border border-white/10 bg-[#111315] px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
              )}
            </div>

            {/* Delete Confirmation Area */}
            {confirmDelete && (
              <div role="alert" className="rounded-xl border border-red-500/35 bg-red-500/10 p-4">
                <p className="text-xs font-medium text-red-100">
                  Hapus report atas nama <strong>{report.athleteName}</strong> secara permanen? Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="min-h-9 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
                  >
                    {busy ? 'Menghapus...' : 'Ya, hapus report'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-9 rounded-lg bg-white/10 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/15"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0e1012] px-6 py-4">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={requestClose}
                className="min-h-11 rounded-xl bg-[#26292e] px-5 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#31353b] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !isDirty}
                className="min-h-11 rounded-xl bg-white px-5 py-2 text-sm font-semibold text-[#111315] transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}
