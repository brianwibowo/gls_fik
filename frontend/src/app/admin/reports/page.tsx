'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  Pencil,
  RotateCcw,
  Search,
} from 'lucide-react';
import { apiGetAdminReports } from '@/lib/api';
import { downloadAthleteReportPdf } from '@/lib/report-pdf';
import { englishCategoryName, videoLevelLabel } from '@/lib/video-level';
import { EditReportModal } from '@/components/EditReportModal';
import { assessmentScore } from '@/lib/assessment';
import type { AthleteReport } from '@/lib/types';

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminAthleteReportsPage() {
  const [reports, setReports] = useState<AthleteReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  // Cascading filters: General -> Specific (Daerah -> Klub -> Alat -> Nama)
  const [selectedRegion, setSelectedRegion] = useState('all');
  const [selectedClub, setSelectedClub] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchName, setSearchName] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Edit modal
  const [editingReport, setEditingReport] = useState<AthleteReport | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiGetAdminReports();
      setReports(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat semua report atlet.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Step 1: Distinct regions (most general)
  const regions = useMemo(() => {
    return Array.from(new Set(reports.map((r) => r.region.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [reports]);

  // Step 2: Distinct clubs filtered by selected region
  const clubs = useMemo(() => {
    const scoped = selectedRegion === 'all' ? reports : reports.filter((r) => r.region === selectedRegion);
    return Array.from(new Set(scoped.map((r) => r.club.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [reports, selectedRegion]);

  // Step 3: Distinct apparatus categories
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    reports.forEach((r) => {
      if (r.categoryId) {
        map.set(r.categoryId, englishCategoryName(r.categoryId, r.categoryName) || r.categoryName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchName.trim().toLowerCase();
    return reports.filter((r) => {
      if (selectedRegion !== 'all' && r.region !== selectedRegion) return false;
      if (selectedClub !== 'all' && r.club !== selectedClub) return false;
      if (selectedCategory !== 'all' && r.categoryId !== selectedCategory) return false;
      if (q && !r.athleteName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reports, selectedRegion, selectedClub, selectedCategory, searchName]);

  const stats = useMemo(() => {
    const totalReports = filteredReports.length;
    const uniqueRegions = new Set(filteredReports.map((r) => r.region.trim().toLowerCase()).filter(Boolean)).size;
    const uniqueClubs = new Set(filteredReports.map((r) => r.club.trim().toLowerCase()).filter(Boolean)).size;
    const avgPct = totalReports
      ? Math.round(filteredReports.reduce((sum, r) => sum + r.percentage, 0) / totalReports)
      : 0;
    return { totalReports, uniqueRegions, uniqueClubs, avgPct };
  }, [filteredReports]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedReports = filteredReports.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const hasActiveFilter =
    selectedRegion !== 'all' ||
    selectedClub !== 'all' ||
    selectedCategory !== 'all' ||
    searchName.trim() !== '';

  function resetFilters() {
    setSelectedRegion('all');
    setSelectedClub('all');
    setSelectedCategory('all');
    setSearchName('');
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Rekap Penilaian GCL
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Hasil Semua Report Atlet
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau hasil penguasaan keterampilan seluruh atlet dari semua coach. Filter mulai dari Daerah, Klub, Apparatus, hingga Nama Atlet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadReports()}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Muat Ulang</span>
        </button>
      </header>

      {/* KPI Summary */}
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <dt className="text-xs font-semibold text-slate-500">Total Report</dt>
          <dd className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{stats.totalReports}</dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <dt className="text-xs font-semibold text-slate-500">Daerah</dt>
          <dd className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{stats.uniqueRegions}</dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <dt className="text-xs font-semibold text-slate-500">Klub</dt>
          <dd className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{stats.uniqueClubs}</dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <dt className="text-xs font-semibold text-slate-500">Rata-rata Penguasaan</dt>
          <dd className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">{stats.avgPct}%</dd>
        </div>
      </dl>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          {notice}
        </p>
      )}

      {/* Cascading Filters: Daerah -> Klub -> Alat -> Nama Atlet */}
      <section
        aria-label="Filter report atlet"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Daerah */}
          <div>
            <label htmlFor="admin-filter-region" className="mb-1.5 block text-xs font-bold text-slate-600">
              Daerah
            </label>
            <div className="relative">
              <select
                id="admin-filter-region"
                value={selectedRegion}
                onChange={(event) => {
                  setSelectedRegion(event.target.value);
                  setSelectedClub('all');
                  setPage(1);
                }}
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-sm font-medium text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
              >
                <option value="all">Semua daerah</option>
                {regions.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* 2. Klub (cascades from Daerah) */}
          <div>
            <label htmlFor="admin-filter-club" className="mb-1.5 block text-xs font-bold text-slate-600">
              Klub
            </label>
            <div className="relative">
              <select
                id="admin-filter-club"
                value={selectedClub}
                onChange={(event) => {
                  setSelectedClub(event.target.value);
                  setPage(1);
                }}
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-sm font-medium text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
              >
                <option value="all">
                  {selectedRegion === 'all' ? 'Semua klub' : `Semua klub di ${selectedRegion}`}
                </option>
                {clubs.map((club) => (
                  <option key={club} value={club}>
                    {club}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* 3. Apparatus */}
          <div>
            <label htmlFor="admin-filter-category" className="mb-1.5 block text-xs font-bold text-slate-600">
              Apparatus
            </label>
            <div className="relative">
              <select
                id="admin-filter-category"
                value={selectedCategory}
                onChange={(event) => {
                  setSelectedCategory(event.target.value);
                  setPage(1);
                }}
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-sm font-medium text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
              >
                <option value="all">Semua apparatus</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* 4. Nama Atlet */}
          <div>
            <label htmlFor="admin-filter-name" className="mb-1.5 block text-xs font-bold text-slate-600">
              Nama Atlet
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-filter-name"
                type="search"
                value={searchName}
                placeholder="Cari nama atlet..."
                onChange={(event) => {
                  setSearchName(event.target.value);
                  setPage(1);
                }}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-500">
              Menampilkan <strong>{filteredReports.length}</strong> dari {reports.length} report
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Hapus Filter</span>
            </button>
          </div>
        )}
      </section>

      {/* Main Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <p role="status" className="p-10 text-center text-sm text-slate-500">
            Memuat data report atlet...
          </p>
        ) : loadError ? (
          <div role="alert" className="p-10 text-center">
            <p className="text-sm font-medium text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadReports()}
              className="mt-4 min-h-10 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : paginatedReports.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            {reports.length === 0
              ? 'Belum ada report penilaian atlet yang masuk.'
              : 'Tidak ada report atlet yang sesuai dengan filter saat ini.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Nama Atlet</th>
                  <th className="px-4 py-3.5">Klub</th>
                  <th className="px-4 py-3.5">Daerah</th>
                  <th className="px-4 py-3.5">Apparatus &amp; Level</th>
                  <th className="px-4 py-3.5">Progres</th>
                  <th className="px-4 py-3.5">Penginput &amp; Tanggal</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedReports.map((report) => {
                  const pct = Math.round(report.percentage);
                  const categoryLabel =
                    englishCategoryName(report.categoryId, report.categoryName) || report.categoryName || '-';
                  const levelLabel = report.videoLevel ? videoLevelLabel(report.videoLevel) : '';
                  return (
                    <tr key={report.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-bold text-slate-900">{report.athleteName}</td>
                      <td className="px-4 py-3.5 text-slate-700">{report.club}</td>
                      <td className="px-4 py-3.5 text-slate-700">{report.region}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-800">{categoryLabel}</span>
                          {levelLabel && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                              {levelLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex min-w-[130px] flex-col gap-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-black text-emerald-700 tabular-nums">{pct}%</span>
                            <span className="text-slate-500 tabular-nums">
                              {assessmentScore(report.items).earned.toFixed(2).replace('.', ',')} / {assessmentScore(report.items).maximum.toFixed(2).replace('.', ',')} pt ({report.masteredCount}/{report.totalCount})
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        <div className="font-semibold text-slate-700">{report.coachName || 'Coach'}</div>
                        <div>{formatDate(report.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => downloadAthleteReportPdf(report)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            aria-label={`Unduh PDF ${report.athleteName}`}
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingReport(report)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            aria-label={`Edit hasil ${report.athleteName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && !loadError && filteredReports.length > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
              <span>Baris per halaman</span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-800"
              >
                {[10, 20, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </footer>
        )}
      </section>

      {/* Edit Modal */}
      {editingReport && (
        <EditReportModal
          report={editingReport}
          recentClubs={clubs}
          recentRegions={regions}
          onClose={() => setEditingReport(null)}
          onUpdated={(updated) => {
            setReports((current) =>
              current.map((entry) => (entry.id === updated.id ? updated : entry)),
            );
            setNotice(`Report atlet "${updated.athleteName}" berhasil diperbarui.`);
          }}
          onDeleted={(deletedId) => {
            setReports((current) => current.filter((entry) => entry.id !== deletedId));
            setNotice('Report atlet berhasil dihapus.');
          }}
        />
      )}
    </div>
  );
}
