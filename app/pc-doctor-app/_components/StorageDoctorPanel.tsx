'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  HardDrive,
  Sparkles,
  Copy,
  FileWarning,
  Trash2,
  ShieldCheck,
  RefreshCw,
  CheckSquare,
  Square,
  FolderOpen,
} from 'lucide-react'
import type { StorageReport } from './HealthRing'

interface StorageDoctorPanelProps {
  pcName: string
  diskFreeGb?: number
  diskTotalGb?: number
  diskUsagePercent?: number
  report?: StorageReport | null
  busy: boolean
  onTriggerDeepScan: () => void
  onApproveCleanup: (payload: { categories: string[]; filePaths: string[] }) => void
}

function formatSize(mb: number) {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`
  return `${mb.toFixed(1)} MB`
}

function shortPath(fullPath: string) {
  const parts = fullPath.split(/[\\/]/)
  if (parts.length <= 3) return fullPath
  return `…\\${parts.slice(-3).join('\\')}`
}

export function StorageDoctorPanel({
  pcName,
  diskFreeGb,
  diskTotalGb,
  diskUsagePercent,
  report,
  busy,
  onTriggerDeepScan,
  onApproveCleanup,
}: StorageDoctorPanelProps) {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'junk' | 'duplicates' | 'installers' | 'large'>('junk')
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Reset selections cleanly whenever a fresh scan arrives
  useEffect(() => {
    if (!report) return
    setSelectedCategories(
      report.junkCategories
        .filter((c) => c.safeAutoSelect && c.sizeMb > 0)
        .map((c) => c.id)
    )
    setSelectedFiles([])
  }, [report?.scannedAt])

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleFile = (filePath: string) => {
    setSelectedFiles((prev) =>
      prev.includes(filePath) ? prev.filter((x) => x !== filePath) : [...prev, filePath]
    )
  }

  const selectAllDuplicates = () => {
    if (!report) return
    const allDupPaths = report.duplicateGroups.flatMap((g) => g.duplicates.map((d) => d.path))
    setSelectedFiles((prev) => Array.from(new Set([...prev, ...allDupPaths])))
  }

  const selectedMb = useMemo(() => {
    if (!report) return 0
    let total = 0
    for (const c of report.junkCategories) {
      if (selectedCategories.includes(c.id)) total += c.sizeMb
    }
    const fileSizeMap = new Map<string, number>()
    for (const g of report.duplicateGroups) {
      for (const d of g.duplicates) fileSizeMap.set(d.path, d.sizeMb)
    }
    for (const f of report.oldInstallers) fileSizeMap.set(f.path, f.sizeMb)
    for (const f of report.largeFiles) fileSizeMap.set(f.path, f.sizeMb)

    for (const p of selectedFiles) {
      total += fileSizeMap.get(p) || 0
    }
    return Number(total.toFixed(1))
  }, [report, selectedCategories, selectedFiles])

  const totalSelectedCount = selectedCategories.length + selectedFiles.length
  const isLowDisk = typeof diskUsagePercent === 'number' && diskUsagePercent >= 85

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Storage Doctor &amp; Duplicate Finder
        </h2>
        {isLowDisk && (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
            Low Disk Warning ({diskFreeGb} GB free)
          </span>
        )}
      </div>

      <div className="rounded-3xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
        {/* Disk Health Summary */}
        {typeof diskTotalGb === 'number' && diskTotalGb > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-blue-400" />
                Local Disk (C:)
              </span>
              <span className="font-semibold text-slate-400">
                {diskFreeGb} GB free of {diskTotalGb} GB
              </span>
            </div>
            <div className="h-3 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  (diskUsagePercent || 0) >= 88
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                    : (diskUsagePercent || 0) >= 75
                    ? 'bg-amber-500'
                    : 'bg-blue-500'
                }`}
                style={{ width: `${Math.min(100, diskUsagePercent || 0)}%` }}
              />
            </div>
          </div>
        )}

        {/* Deep Scan Trigger Button */}
        <button
          type="button"
          disabled={busy}
          onClick={onTriggerDeepScan}
          className="w-full min-h-[56px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          {busy ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <Sparkles className="w-5 h-5" />
          )}
          {report ? 'Re-Scan Useless & Duplicate Files' : 'Deep Scan Useless & Duplicate Files'}
        </button>

        {!report ? (
          <p className="text-xs text-slate-400 text-center leading-relaxed">
            Finds browser caches, Recycle Bin bloat, old installers, exact duplicate files, and large space hogs. Nothing is deleted until you review &amp; approve.
          </p>
        ) : (
          <div className="space-y-4 pt-1">
            {/* Reclaimable Hero */}
            <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider font-bold text-cyan-400">
                  Reclaimable Space Found
                </div>
                <div className="text-2xl font-black text-white mt-0.5">
                  {formatSize(report.totalReclaimableMb)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {report.duplicateFilesCount} duplicates • {formatSize(report.totalJunkMb)} junk •{' '}
                  {report.oldInstallers.length} old installers
                </div>
              </div>
              <ShieldCheck className="w-9 h-9 text-emerald-400 shrink-0" />
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('junk')}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'junk' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Junk
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('duplicates')}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'duplicates' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Dupes ({report.duplicateFilesCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('installers')}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'installers' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Setups ({report.oldInstallers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('large')}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'large' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Large ({report.largeFiles.length})
              </button>
            </div>

            {/* TAB 1: SAFE JUNK & CACHES */}
            {activeTab === 'junk' && (
              <div className="space-y-2">
                {report.junkCategories.map((cat) => {
                  const checked = selectedCategories.includes(cat.id)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`w-full text-left rounded-2xl p-3.5 border flex items-start gap-3 transition-all cursor-pointer ${
                        checked
                          ? 'bg-blue-500/10 border-blue-500/40'
                          : 'bg-slate-950/70 border-slate-800'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{cat.label}</span>
                          <span className="text-xs font-extrabold text-cyan-300 shrink-0">
                            {formatSize(cat.sizeMb)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{cat.description}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* TAB 2: DUPLICATE FILES */}
            {activeTab === 'duplicates' && (
              <div className="space-y-3">
                {report.duplicateGroups.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No duplicate files (&ge; 100 KB) found in your user folders!
                  </p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Originals stay safe; select copies to remove:
                      </span>
                      <button
                        type="button"
                        onClick={selectAllDuplicates}
                        className="text-xs font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        Select All Copies
                      </button>
                    </div>

                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {report.duplicateGroups.map((group) => (
                        <div
                          key={group.hash}
                          className="rounded-2xl bg-slate-950 border border-slate-800 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                              <Copy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              {group.name}
                            </span>
                            <span className="text-[11px] font-bold text-amber-300 shrink-0">
                              +{formatSize(group.wastedMb)} wasted
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-400/90 truncate">
                            KEEP: {shortPath(group.keepPath)}
                          </div>
                          {group.duplicates.map((dup) => {
                            const checked = selectedFiles.includes(dup.path)
                            return (
                              <button
                                key={dup.path}
                                type="button"
                                onClick={() => toggleFile(dup.path)}
                                className={`w-full text-left rounded-xl p-2 border flex items-center gap-2 text-[11px] cursor-pointer ${
                                  checked
                                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-300'
                                }`}
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-rose-400 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-600 shrink-0" />
                                )}
                                <span className="truncate flex-1">{shortPath(dup.path)}</span>
                                <span className="font-bold shrink-0">{formatSize(dup.sizeMb)}</span>
                              </button>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 3: OLD DOWNLOADED INSTALLERS */}
            {activeTab === 'installers' && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {report.oldInstallers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No old installer files (.exe/.msi/.iso &gt; 14 days) found in Downloads.
                  </p>
                ) : (
                  report.oldInstallers.map((file) => {
                    const checked = selectedFiles.includes(file.path)
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => toggleFile(file.path)}
                        className={`w-full text-left rounded-2xl p-3 border flex items-center gap-3 cursor-pointer ${
                          checked
                            ? 'bg-rose-500/15 border-rose-500/40'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-5 h-5 text-rose-400 shrink-0" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-600 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate">{file.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {shortPath(file.path)}
                          </div>
                        </div>
                        <span className="text-xs font-extrabold text-amber-300 shrink-0">
                          {formatSize(file.sizeMb)}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            )}

            {/* TAB 4: LARGEST SPACE HOGS */}
            {activeTab === 'large' && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {report.largeFiles.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No files over 50 MB found in user folders.
                  </p>
                ) : (
                  report.largeFiles.map((file) => {
                    const checked = selectedFiles.includes(file.path)
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => toggleFile(file.path)}
                        className={`w-full text-left rounded-2xl p-3 border flex items-center gap-3 cursor-pointer ${
                          checked
                            ? 'bg-rose-500/15 border-rose-500/40'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-5 h-5 text-rose-400 shrink-0" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-600 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                            <FolderOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            {file.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {shortPath(file.path)}
                          </div>
                        </div>
                        <span className="text-xs font-extrabold text-rose-300 shrink-0">
                          {formatSize(file.sizeMb)}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            )}

            {/* EXPLICIT OWNER PERMISSION ACTION BUTTON */}
            <button
              type="button"
              disabled={busy || totalSelectedCount === 0}
              onClick={() => setConfirmOpen(true)}
              className="w-full min-h-[60px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-45 text-white font-extrabold text-base shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
              {totalSelectedCount === 0
                ? 'Select Items Above to Clean'
                : `Approve & Remove Selected (${formatSize(selectedMb)})`}
            </button>
          </div>
        )}
      </div>

      {/* OWNER PERMISSION CONFIRMATION MODAL */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-emerald-500/40 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <FileWarning className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-extrabold text-white">
              Confirm Cleanup on {pcName}?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              You are giving permission to remove{' '}
              <strong className="text-white">{selectedCategories.length} junk categories</strong>{' '}
              and{' '}
              <strong className="text-white">{selectedFiles.length} selected files</strong>{' '}
              (est. <strong className="text-emerald-400">{formatSize(selectedMb)}</strong> freed).
              Original files marked KEEP will not be touched.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[52px] rounded-2xl bg-slate-800 text-sm font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false)
                  onApproveCleanup({
                    categories: selectedCategories,
                    filePaths: selectedFiles,
                  })
                }}
                className="min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-sm font-bold text-white cursor-pointer"
              >
                Yes, Clean Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
