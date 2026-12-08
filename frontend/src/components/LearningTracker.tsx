'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import {
  apiCreateAthleteReport,
  apiGetLearningTracker,
  apiGetVideoById,
  apiGetVideoReports,
  getAuthToken,
} from '@/lib/api';
import { downloadAthleteReportPdf } from '@/lib/report-pdf';
import { assessmentScore, itemPoints, wordChecklist, WORD_SCORING_VERSION } from '@/lib/assessment';
import { EditReportModal } from '@/components/EditReportModal';
import type {
  AthleteReport,
  AthleteReportItem,
  ChecklistDefinition,
  ReportItemStatus,
} from '@/lib/types';
import styles from './LearningTracker.module.css';

interface LearningTrackerProps {
  videoId: string;
  onLogin: () => void;
}

const statusOptions: Array<{ value: ReportItemStatus; label: string }> = [
  { value: 'pending', label: 'Belum dikuasai' },
  { value: 'understood', label: 'Sudah dikuasai' },
];

function capitalizeWords(value: string): string {
  return value.replace(/(^|\s)([a-z\u00e0-\u00ff])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

function formatPoint(earned: number): string {
  return earned.toFixed(2).replace('.', ',');
}

function buildInitialItems(defs: ChecklistDefinition[]): AthleteReportItem[] {
  return defs.map((def) => ({
    id: def.id,
    name: def.name,
    points: def.points,
    status: 'pending',
    note: '',
  }));
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function LearningTracker({ videoId, onLogin }: LearningTrackerProps) {
  const { isReady, isLoggedIn, user } = useAuth();
  const sessionToken = getAuthToken();

  if (!isReady) {
    return <p className={styles.feedback} role="status">Menyiapkan formulir penilaian...</p>;
  }

  if (!isLoggedIn || !user || !sessionToken) {
    return (
      <section className={styles.guest} aria-label="Checklist Penguasaan Keterampilan">
        <div>
          <h2>Checklist Penguasaan Keterampilan</h2>
          <p>Masuk untuk mengisi penilaian keterampilan per atlet, mengunduh report PDF, dan menyimpan rekap.</p>
        </div>
        <button type="button" className={styles.primaryButton} onClick={onLogin}>
          Masuk untuk mulai menilai
        </button>
      </section>
    );
  }

  return (
    <CoachAssessmentWorkspace
      key={`${user.id}:${videoId}:${sessionToken}`}
      videoId={videoId}
      sessionToken={sessionToken}
    />
  );
}

function ItemNotes({
  item,
  noteId,
  onSave,
}: {
  item: AthleteReportItem;
  noteId: string;
  onSave: (note: string) => void;
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const previousMode = useRef(mode);

  useEffect(() => {
    if (mode === 'edit') textareaRef.current?.focus();
    if (mode === 'delete') deleteRef.current?.focus();
    if (mode === 'view' && previousMode.current !== 'view') actionRef.current?.focus();
    previousMode.current = mode;
  }, [mode]);

  function startEditing() {
    setDraft(item.note);
    setMode('edit');
  }

  return (
    <div className={styles.itemNotes}>
      {mode === 'edit' ? (
        <div className={styles.noteEditor}>
          <label className={styles.fieldLabel} htmlFor={noteId}>
            Catatan untuk {item.name}
          </label>
          <textarea
            ref={textareaRef}
            id={noteId}
            rows={2}
            maxLength={2000}
            value={draft}
            placeholder="Catatan koreksi teknik untuk atlet ini..."
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={styles.noteFooter}>
            <div className={styles.noteActions}>
              <button
                type="button"
                className={styles.primaryButtonSm}
                disabled={!draft.trim() || draft.trim() === item.note}
                onClick={() => {
                  onSave(draft.trim());
                  setMode('view');
                }}
              >
                Simpan catatan
              </button>
              <button
                type="button"
                className={styles.secondaryButtonSm}
                onClick={() => setMode('view')}
              >
                Batal
              </button>
            </div>
            <span className={styles.helper}>{draft.length}/2000</span>
          </div>
        </div>
      ) : item.note ? (
        <div className={styles.noteCard}>
          <p className={styles.noteText}>{item.note}</p>
          {mode === 'delete' ? (
            <div className={styles.deletePrompt} role="group" aria-label={`Konfirmasi hapus catatan untuk ${item.name}`}>
              <p>Hapus catatan ini?</p>
              <div className={styles.noteActions}>
                <button
                  ref={deleteRef}
                  type="button"
                  className={styles.deleteButtonSm}
                  onClick={() => {
                    onSave('');
                    setMode('view');
                  }}
                >
                  Ya, hapus
                </button>
                <button
                  type="button"
                  className={styles.secondaryButtonSm}
                  onClick={() => setMode('view')}
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.noteActions}>
              <button
                ref={actionRef}
                type="button"
                className={styles.noteButton}
                aria-label={`Ubah catatan untuk ${item.name}`}
                onClick={startEditing}
              >
                <Pencil size={13} aria-hidden="true" />
                Ubah
              </button>
              <button
                type="button"
                className={styles.noteButton}
                aria-label={`Hapus catatan untuk ${item.name}`}
                onClick={() => setMode('delete')}
              >
                <Trash2 size={13} aria-hidden="true" />
                Hapus
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          ref={actionRef}
          type="button"
          className={styles.noteButton}
          aria-label={`Tambah catatan untuk ${item.name}`}
          onClick={startEditing}
        >
          <Plus size={14} aria-hidden="true" />
          Tambah catatan
        </button>
      )}
    </div>
  );
}

function CoachAssessmentWorkspace({
  videoId,
  sessionToken,
}: {
  videoId: string;
  sessionToken: string;
}) {
  const headingId = useId();
  const [checklistDefs, setChecklistDefs] = useState<ChecklistDefinition[]>([]);
  const [items, setItems] = useState<AthleteReportItem[]>([]);
  const [reports, setReports] = useState<AthleteReport[]>([]);
  const [recentClubs, setRecentClubs] = useState<string[]>([]);
  const [recentRegions, setRecentRegions] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Entry form state
  const [athleteName, setAthleteName] = useState('');
  const [club, setClub] = useState('');
  const [region, setRegion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitNotice, setSubmitNotice] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Report table filter & pagination state
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterClub, setFilterClub] = useState('all');
  const [searchName, setSearchName] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Edit modal state
  const [editingReport, setEditingReport] = useState<AthleteReport | null>(null);

  const loadData = useCallback(async () => {
    if (getAuthToken() !== sessionToken) return;
    setLoading(true);
    setLoadError('');
    try {
      const [trackerData, reportsData, video] = await Promise.all([
        apiGetLearningTracker(videoId),
        apiGetVideoReports(videoId),
        apiGetVideoById(videoId),
      ]);
      if (getAuthToken() !== sessionToken) return;
      const expected = wordChecklist(video.categoryId, video.level, video.episodeNum);
      if (expected && (video.checklistVersion !== WORD_SCORING_VERSION || expected.length !== trackerData.items.length || expected.some((item, index) => item.name !== trackerData.items[index].name || item.points !== trackerData.items[index].points))) {
        throw new Error('Checklist dan bobot Word belum tersedia di server. Perbarui backend GCL lalu muat ulang halaman ini.');
      }
      const defs = trackerData.items.map((item) => ({ id: item.id, name: item.name, points: item.points }));
      setChecklistDefs(defs);
      setItems(buildInitialItems(defs));
      setReports(reportsData.reports);
      setRecentClubs(reportsData.recentClubs);
      setRecentRegions(reportsData.recentRegions);
    } catch (err) {
      if (getAuthToken() === sessionToken) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat formulir penilaian.');
      }
    } finally {
      setLoading(false);
    }
  }, [videoId, sessionToken]);

  useEffect(() => {
    void loadData();
  }, [loadData, reloadTick]);

  useEffect(() => {
    if (!submitNotice) return;
    const timer = setTimeout(() => setSubmitNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [submitNotice]);

  // Dirty state for main entry form
  const isFormDirty = useMemo(() => {
    if (athleteName.trim() !== '') return true;
    return items.some((item) => item.status === 'understood' || item.note.trim() !== '');
  }, [athleteName, items]);

  useEffect(() => {
    if (!isFormDirty) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [isFormDirty]);

  function updateItem(id: string, patch: Partial<Pick<AthleteReportItem, 'status' | 'note'>>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function resetEntryForm() {
    setAthleteName('');
    setClub('');
    setRegion('');
    setItems(buildInitialItems(checklistDefs));
    setSubmitError('');
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = capitalizeWords(athleteName.trim());
    const trimmedClub = capitalizeWords(club.trim());
    const trimmedRegion = capitalizeWords(region.trim());

    if (!trimmedName || !trimmedClub || !trimmedRegion) {
      setSubmitError('Nama atlet, klub, dan daerah wajib diisi sebelum submit.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    setSubmitNotice('');

    try {
      const created = await apiCreateAthleteReport(videoId, {
        athleteName: trimmedName,
        club: trimmedClub,
        region: trimmedRegion,
        items: items.map((item) => ({
          ...item,
          note: item.note.trim(),
        })),
      });

      setReports((current) => [created, ...current]);
      setRecentClubs((current) => {
        const filtered = current.filter((c) => c.toLowerCase() !== trimmedClub.toLowerCase());
        return [trimmedClub, ...filtered].slice(0, 12);
      });
      setRecentRegions((current) => {
        const filtered = current.filter((r) => r.toLowerCase() !== trimmedRegion.toLowerCase());
        return [trimmedRegion, ...filtered].slice(0, 12);
      });

      resetEntryForm();
      setPage(1);
      setSubmitNotice(
        `Report "${created.athleteName}" berhasil disimpan. Formulir siap untuk input berikutnya.`,
      );
      nameInputRef.current?.focus();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan report penilaian.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetClick() {
    if (isFormDirty && !confirm('Kosongkan isian penilaian atlet yang sedang dikerjakan?')) {
      return;
    }
    resetEntryForm();
  }

  // Live summary numbers
  const total = items.length;
  const mastered = items.filter((item) => item.status === 'understood').length;
  const unmastered = total - mastered;
  const score = assessmentScore(items);
  const percentage = Math.round(score.percentage);
  const totalPoint = score.earned;
  const nextPending = items.find((item) => item.status !== 'understood');

  // Cascading filter options for report table
  const availableRegions = useMemo(() => {
    return Array.from(new Set(reports.map((r) => r.region.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [reports]);

  const availableClubs = useMemo(() => {
    const source = filterRegion === 'all' ? reports : reports.filter((r) => r.region === filterRegion);
    return Array.from(new Set(source.map((r) => r.club.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [reports, filterRegion]);

  const filteredReports = useMemo(() => {
    const q = searchName.trim().toLowerCase();
    return reports.filter((r) => {
      if (filterRegion !== 'all' && r.region !== filterRegion) return false;
      if (filterClub !== 'all' && r.club !== filterClub) return false;
      if (q && !`${r.athleteName} ${r.club} ${r.region}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reports, filterRegion, filterClub, searchName]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedReports = filteredReports.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  if (loading) {
    return (
      <section className={styles.feedback} aria-label="Checklist Penguasaan Keterampilan">
        <h2>Checklist Penguasaan Keterampilan</h2>
        <p role="status">Memuat daftar keterampilan dan report...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className={styles.feedback} aria-label="Checklist Penguasaan Keterampilan">
        <h2>Checklist Penguasaan Keterampilan</h2>
        <div role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setReloadTick((value) => value + 1)}
          >
            Muat ulang
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className={styles.root}>
      {/* Unified Card: Data Atlet | Skill Progress Summary */}
      <form onSubmit={handleSubmit} className={styles.workspaceCard} aria-labelledby={`${headingId}-checklist`}>
        {/* Left Pane: Data Atlet */}
        <div className={styles.leftPane}>
          <div className={styles.sectionHeading}>
            <h2 id={`${headingId}-checklist`}>Data Atlet</h2>
            {isFormDirty && <span className={styles.dirtyBadge}>Sedang diisi</span>}
          </div>

          <div className={styles.identityBlock}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor={`${headingId}-athlete-name`}>
                Nama Atlet
              </label>
              <input
                ref={nameInputRef}
                id={`${headingId}-athlete-name`}
                type="text"
                required
                maxLength={128}
                disabled={submitting}
                value={athleteName}
                placeholder="Masukkan nama lengkap atlet"
                onChange={(event) => setAthleteName(capitalizeWords(event.target.value))}
                className={styles.input}
              />
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor={`${headingId}-club`}>
                  Klub
                </label>
                <input
                  id={`${headingId}-club`}
                  type="text"
                  required
                  maxLength={128}
                  disabled={submitting}
                  list={`${headingId}-club-list`}
                  value={club}
                  placeholder="Contoh: Persani Jakarta"
                  onChange={(event) => setClub(capitalizeWords(event.target.value))}
                  className={styles.input}
                />
                {recentClubs.length > 0 && (
                  <>
                    <datalist id={`${headingId}-club-list`}>
                      {recentClubs.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    <div className={styles.chipRow} aria-label="Pilih cepat klub terakhir">
                      {recentClubs.slice(0, 5).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setClub(c)}
                          className={`${styles.chip} ${club.toLowerCase() === c.toLowerCase() ? styles.chipActive : ''}`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor={`${headingId}-region`}>
                  Daerah
                </label>
                <input
                  id={`${headingId}-region`}
                  type="text"
                  required
                  maxLength={128}
                  disabled={submitting}
                  list={`${headingId}-region-list`}
                  value={region}
                  placeholder="Contoh: DKI Jakarta"
                  onChange={(event) => setRegion(capitalizeWords(event.target.value))}
                  className={styles.input}
                />
                {recentRegions.length > 0 && (
                  <>
                    <datalist id={`${headingId}-region-list`}>
                      {recentRegions.map((r) => (
                        <option key={r} value={r} />
                      ))}
                    </datalist>
                    <div className={styles.chipRow} aria-label="Pilih cepat daerah terakhir">
                      {recentRegions.slice(0, 5).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRegion(r)}
                          className={`${styles.chip} ${region.toLowerCase() === r.toLowerCase() ? styles.chipActive : ''}`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Pane: Skill Progress Summary */}
        <div className={styles.rightPane} aria-labelledby={`${headingId}-summary`}>
          <h2 id={`${headingId}-summary`}>Skill Progress Summary</h2>

          {/* Checklist Dropdowns inside Skill Progress Summary */}
          {total > 0 ? (
            <ol className={styles.items}>
              {items.map((item, index) => {
                const statusId = `${headingId}-status-${index}`;
                const noteId = `${headingId}-note-${index}`;
                const itemMaxPoint = itemPoints(item, total);
                const isMastered = item.status === 'understood';
                return (
                  <li key={item.id}>
                    <div className={styles.itemMain}>
                      <span className={styles.itemNumber} aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className={styles.itemTitleWrap}>
                        <label htmlFor={statusId} className={styles.itemName}>
                          {item.name}
                        </label>
                        <span className={`${styles.itemPoint} ${isMastered ? styles.itemPointEarned : ''}`}>
                          {isMastered
                            ? `${formatPoint(itemMaxPoint)} / ${formatPoint(itemMaxPoint)} point`
                            : `0,00 / ${formatPoint(itemMaxPoint)} point`}
                        </span>
                      </div>
                      <div className={styles.statusField} data-status={item.status}>
                        <select
                          id={statusId}
                          className={styles.statusControl}
                          aria-label={`Status ${item.name}`}
                          disabled={submitting}
                          value={item.status}
                          onChange={(event) =>
                            updateItem(item.id, { status: event.target.value as ReportItemStatus })
                          }
                        >
                          {statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className={styles.statusChevron} size={15} aria-hidden="true" />
                      </div>
                    </div>
                    <ItemNotes item={item} noteId={noteId} onSave={(note) => updateItem(item.id, { note })} />
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={styles.summaryEmpty}>Belum ada checklist materi.</p>
          )}

          {/* Percentage & Total Point Summary */}
          {total > 0 && (
            <div className={styles.scoreSummaryBox}>
              <div className={styles.scoreGrid}>
                <div>
                  <span className={styles.scoreLabel}>Penguasaan</span>
                  <strong className={styles.scoreValue}>{percentage}%</strong>
                  <span className={styles.scoreSub}>
                    {mastered} dari {total} dikuasai
                  </span>
                </div>
                <div>
                  <span className={styles.scoreLabel}>Total Point</span>
                  <strong className={styles.scoreValueAccent}>{formatPoint(totalPoint)}</strong>
                  <span className={styles.scoreSub}>dari {formatPoint(score.maximum)} point</span>
                </div>
              </div>

              <div
                className={styles.track}
                role="progressbar"
                aria-label="Poin penguasaan keterampilan"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                aria-valuetext={`${formatPoint(totalPoint)} dari ${formatPoint(score.maximum)} poin`}
              >
                <span style={{ width: `${percentage}%` }} />
              </div>

              <dl className={styles.totals}>
                <div>
                  <dt>Sudah dikuasai</dt>
                  <dd>{mastered}</dd>
                </div>
                <div>
                  <dt>Belum dikuasai</dt>
                  <dd>{unmastered}</dd>
                </div>
              </dl>

              <div className={styles.next}>
                <h3>Fokus berikutnya</h3>
                <p>
                  {nextPending
                    ? `Pelajari ${nextPending.name}.`
                    : 'Semua keterampilan pada level ini sudah dikuasai.'}
                </p>
              </div>
            </div>
          )}

          {submitError && (
            <div role="alert" className={styles.alertError}>
              {submitError}
            </div>
          )}
          {submitNotice && (
            <div role="status" className={styles.alertSuccess}>
              {submitNotice}
            </div>
          )}

          <div className={styles.submitFooter}>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResetClick}
              className={styles.secondaryButton}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
            <button type="submit" disabled={submitting} className={styles.primaryButton}>
              {submitting ? 'Menyimpan...' : 'Submit Penilaian'}
            </button>
          </div>
        </div>
      </form>

      {/* Submitted Reports Table */}
      <section className={styles.reportSection} aria-labelledby={`${headingId}-reports`}>
        <div className={styles.reportHeader}>
          <h2 id={`${headingId}-reports`}>Daftar Report Atlet</h2>
          <span className={styles.helper}>{filteredReports.length} report</span>
        </div>

        {/* Filter Bar (General -> Specific: Daerah -> Klub -> Nama) */}
        <div className={styles.filterBar}>
          <div className={styles.filterField}>
            <label htmlFor={`${headingId}-filter-region`} className={styles.fieldLabel}>
              Daerah
            </label>
            <div className={styles.selectWrap}>
              <select
                id={`${headingId}-filter-region`}
                value={filterRegion}
                onChange={(event) => {
                  setFilterRegion(event.target.value);
                  setFilterClub('all');
                  setPage(1);
                }}
                className={styles.filterSelect}
              >
                <option value="all">Semua daerah</option>
                {availableRegions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <ChevronDown className={styles.statusChevron} size={15} aria-hidden="true" />
            </div>
          </div>

          <div className={styles.filterField}>
            <label htmlFor={`${headingId}-filter-club`} className={styles.fieldLabel}>
              Klub
            </label>
            <div className={styles.selectWrap}>
              <select
                id={`${headingId}-filter-club`}
                value={filterClub}
                onChange={(event) => {
                  setFilterClub(event.target.value);
                  setPage(1);
                }}
                className={styles.filterSelect}
              >
                <option value="all">Semua klub</option>
                {availableClubs.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className={styles.statusChevron} size={15} aria-hidden="true" />
            </div>
          </div>

          <div className={styles.filterFieldSearch}>
            <label htmlFor={`${headingId}-search-name`} className={styles.fieldLabel}>
              Cari Nama Atlet
            </label>
            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} aria-hidden="true" />
              <input
                id={`${headingId}-search-name`}
                type="search"
                value={searchName}
                placeholder="Ketik nama atlet..."
                onChange={(event) => {
                  setSearchName(event.target.value);
                  setPage(1);
                }}
                className={styles.searchInput}
              />
            </div>
          </div>

          {(filterRegion !== 'all' || filterClub !== 'all' || searchName.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setFilterRegion('all');
                setFilterClub('all');
                setSearchName('');
                setPage(1);
              }}
              className={styles.clearFilterButton}
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Table */}
        {paginatedReports.length > 0 ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Nama Atlet</th>
                  <th>Klub</th>
                  <th>Daerah</th>
                  <th>Progres</th>
                  <th>Tanggal</th>
                  <th className={styles.thActions}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedReports.map((report) => {
                  const pct = Math.round(report.percentage);
                  return (
                    <tr key={report.id}>
                      <td className={styles.tdStrong}>{report.athleteName}</td>
                      <td>{report.club}</td>
                      <td>{report.region}</td>
                      <td>
                        <div className={styles.progressCell}>
                          <span className={styles.pctBadge}>{pct}%</span>
                          <span className={styles.pctSub}>
                            {formatPoint(assessmentScore(report.items).earned)} / {formatPoint(assessmentScore(report.items).maximum)} pt ({report.masteredCount}/{report.totalCount})
                          </span>
                        </div>
                      </td>
                      <td className={styles.tdMuted}>{formatShortDate(report.createdAt)}</td>
                      <td className={styles.tdActions}>
                        <button
                          type="button"
                          onClick={() => downloadAthleteReportPdf(report)}
                          className={styles.tableActionBtn}
                          aria-label={`Unduh PDF ${report.athleteName}`}
                        >
                          <FileDown size={14} aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingReport(report)}
                          className={styles.tableActionBtn}
                          aria-label={`Edit hasil ${report.athleteName}`}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyTable}>
            {reports.length === 0
              ? 'Belum ada report atlet yang disubmit pada materi ini. Isi formulir di atas lalu klik Submit Penilaian.'
              : 'Tidak ada report yang sesuai dengan filter.'}
          </div>
        )}

        {/* Pagination */}
        {filteredReports.length > 0 && (
          <div className={styles.pagination}>
            <label className={styles.pageSizeLabel}>
              <span>Baris per halaman</span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className={styles.pageSizeSelect}
              >
                {[5, 10, 20].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.pageNav}>
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={styles.pageBtn}
              >
                Sebelumnya
              </button>
              <span className={styles.pageIndicator}>
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className={styles.pageBtn}
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Edit Modal */}
      {editingReport && (
        <EditReportModal
          report={editingReport}
          recentClubs={recentClubs}
          recentRegions={recentRegions}
          onClose={() => setEditingReport(null)}
          onUpdated={(updated) => {
            setReports((current) =>
              current.map((entry) => (entry.id === updated.id ? updated : entry)),
            );
          }}
          onDeleted={(deletedId) => {
            setReports((current) => current.filter((entry) => entry.id !== deletedId));
          }}
        />
      )}
    </div>
  );
}
