import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  History,
  Plus,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ClientGroup,
  PaymentStatus,
  SentHistoryItem,
  WorkEntry,
} from './types';
import {
  buildMonthGrid,
  formatCurrency,
  getTodayISO,
  MONTH_NAMES_LOWER,
  WEEKDAY_LETTERS,
} from './utils/dateTime';
import {
  buildBackupPayload,
  DEFAULT_APARTMENTS,
  loadApartments,
  loadClients,
  loadEntries,
  loadHistory,
  loadZoomScale,
  parseBackupPayload,
  saveApartments,
  saveClients,
  saveEntries,
  saveHistory,
  saveZoomScale,
} from './utils/storage';
import { exportMonthToExcel, type ExportExcelOptions } from './utils/excelExport';
import { saveAndShareTextFile } from './utils/fileShare';
import { DayDetailModal } from './components/DayDetailModal';
import { WorkFormModal } from './components/WorkFormModal';
import { BackupModal } from './components/BackupModal';
import { ExportExcelModal } from './components/ExportExcelModal';
import { HistoryModal } from './components/HistoryModal';
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  type UpdateInfo,
} from './utils/appUpdater';

export function App() {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11

  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [apartments, setApartments] = useState<string[]>(DEFAULT_APARTMENTS);
  const [clients, setClients] = useState<ClientGroup[]>([]);
  const [history, setHistory] = useState<SentHistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Modales
  const [selectedDayISO, setSelectedDayISO] = useState<string | null>(null);
  const [formState, setFormState] = useState<{
    open: boolean;
    initialDate: string;
    editingEntry: WorkEntry | null;
  }>({ open: false, initialDate: getTodayISO(), editingEntry: null });
  const [backupOpen, setBackupOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Estado de exportación / toast / actualización / zoom
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updatingApp, setUpdatingApp] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    (async () => {
      const [
        loadedEntries,
        loadedApts,
        loadedClients,
        loadedHistory,
        loadedZoom,
      ] = await Promise.all([
        loadEntries(),
        loadApartments(),
        loadClients(),
        loadHistory(),
        loadZoomScale(),
      ]);
      setEntries(loadedEntries);
      setApartments(loadedApts);
      setClients(loadedClients);
      setHistory(loadedHistory);
      setZoomScale(loadedZoom);
      document.documentElement.style.zoom = String(loadedZoom);
      setLoaded(true);

      const availableUpdate = await checkForUpdates();
      if (availableUpdate) {
        setUpdateInfo(availableUpdate);
      }
    })();
  }, []);

  const todayISO = getTodayISO();

  const entriesByDate = useMemo(() => {
    const map = new Map<string, WorkEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.date) || [];
      list.push(entry);
      map.set(entry.date, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [entries]);

  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let count = 0;
    let total = 0;
    for (const e of entries) {
      if (e.date.startsWith(prefix)) {
        count += 1;
        total += e.amount;
      }
    }
    return { count, total };
  }, [entries, viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleAddApartment = async (name: string) => {
    if (apartments.includes(name)) return;
    const updated = [...apartments, name];
    setApartments(updated);
    await saveApartments(updated);
  };

  const handleSaveEntry = async (
    data: Omit<WorkEntry, 'id' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => {
    const ts = Date.now();
    let updated: WorkEntry[];

    if (editingId) {
      updated = entries.map((e) =>
        e.id === editingId ? { ...e, ...data, updatedAt: ts } : e
      );
    } else {
      const newEntry: WorkEntry = {
        ...data,
        id: `${ts}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: ts,
        updatedAt: ts,
      };
      updated = [...entries, newEntry];
    }

    setEntries(updated);
    await saveEntries(updated);

    // Asegurar que el apartamento esté en la lista
    if (!apartments.includes(data.apartment)) {
      await handleAddApartment(data.apartment);
    }

    setFormState({ open: false, initialDate: todayISO, editingEntry: null });
    showToast(editingId ? 'Registro actualizado' : 'Trabajo guardado');
  };

  const handleDeleteEntry = async (id: string) => {
    const updated = entries.filter((e) => e.id !== id);
    setEntries(updated);
    await saveEntries(updated);
    showToast('Registro eliminado');
  };

  const handleExportExcel = async (options?: ExportExcelOptions) => {
    setExporting(true);
    try {
      const result = await exportMonthToExcel(
        viewYear,
        viewMonth,
        entries,
        options
      );

      // Registrar automáticamente en el historial de envíos
      const recipientName = options?.clientName
        ? options.clientName
        : options?.apartments && options.apartments.length > 0
        ? `Selección (${options.apartments.join(', ')})`
        : 'Todo el período';

      const newHistoryItem: SentHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sentAt: Date.now(),
        recipientName,
        startDate: result.startDate,
        endDate: result.endDate,
        apartments: result.apartments,
        apartmentBreakdown: result.apartmentBreakdown,
        entryCount: result.entryCount,
        totalAmount: result.totalAmount,
        paymentStatus: 'pendiente',
        paidAmount: 0,
        paidApartments: [],
        note: '',
      };

      const updatedHistory = [newHistoryItem, ...history];
      setHistory(updatedHistory);
      await saveHistory(updatedHistory);

      setExportModalOpen(false);
      showToast(`Excel listo: ${result.fileName}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Error al generar el Excel'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSaveClient = async (name: string, apts: string[]) => {
    const newClient: ClientGroup = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      apartments: apts,
    };
    const updated = [...clients, newClient];
    setClients(updated);
    await saveClients(updated);
    showToast(`Cliente "${name}" guardado`);
  };

  const handleUpdateClient = async (id: string, name: string, apts: string[]) => {
    const updated = clients.map((c) =>
      c.id === id ? { ...c, name, apartments: apts } : c
    );
    setClients(updated);
    await saveClients(updated);
    showToast(`Cliente "${name}" actualizado`);
  };

  const handleDeleteClient = async (id: string) => {
    const updated = clients.filter((c) => c.id !== id);
    setClients(updated);
    await saveClients(updated);
    showToast('Cliente eliminado');
  };

  const handleUpdateHistoryPayment = async (
    id: string,
    status: PaymentStatus,
    paidAmount: number,
    paidApartments: string[],
    note: string
  ) => {
    const updated = history.map((item) =>
      item.id === id
        ? {
            ...item,
            paymentStatus: status,
            paidAmount,
            paidApartments,
            note,
          }
        : item
    );
    setHistory(updated);
    await saveHistory(updated);
    showToast('Estado de pago actualizado');
  };

  const handleDeleteHistoryItem = async (id: string) => {
    const updated = history.filter((h) => h.id !== id);
    setHistory(updated);
    await saveHistory(updated);
    showToast('Registro eliminado del historial');
  };

  const handleExportBackup = async () => {
    const payload = buildBackupPayload(entries, apartments, clients, history);
    const json = JSON.stringify(payload, null, 2);
    const fileName = `Copia_Calenriq_${todayISO}.json`;
    await saveAndShareTextFile(
      fileName,
      json,
      'application/json',
      'Copia de seguridad - Calenriq'
    );
  };

  const handleRestoreBackup = async (jsonText: string) => {
    const parsed = parseBackupPayload(jsonText);
    const restoredClients = parsed.clients ?? [];
    const restoredHistory = parsed.history ?? [];
    setEntries(parsed.entries);
    setApartments(parsed.apartments);
    setClients(restoredClients);
    setHistory(restoredHistory);
    await Promise.all([
      saveEntries(parsed.entries),
      saveApartments(parsed.apartments),
      saveClients(restoredClients),
      saveHistory(restoredHistory),
    ]);
    showToast('Copia de seguridad restaurada');
  };

  const ZOOM_STEPS = [0.9, 1, 1.15, 1.3, 1.45];

  const handleChangeZoom = async (delta: number) => {
    const currentIdx = ZOOM_STEPS.reduce((bestIdx, val, idx) =>
      Math.abs(val - zoomScale) < Math.abs(ZOOM_STEPS[bestIdx] - zoomScale)
        ? idx
        : bestIdx,
    0);
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, currentIdx + delta));
    const nextScale = ZOOM_STEPS[nextIdx];
    setZoomScale(nextScale);
    document.documentElement.style.zoom = String(nextScale);
    await saveZoomScale(nextScale);
  };

  const handleResetZoom = async () => {
    setZoomScale(1);
    document.documentElement.style.zoom = '1';
    await saveZoomScale(1);
  };

  const isViewingCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  if (!loaded) {
    return (
      <div className="loading-screen">
        <p>Cargando...</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Encabezado de días de la semana como en la imagen */}
      <header className="top-bar">
        <div className="month-header-row">
          <div className="month-title-group">
            <h1 className="month-title">{MONTH_NAMES_LOWER[viewMonth]}</h1>
            <span className="year-label">{viewYear}</span>
          </div>

          <div className="month-nav-controls">
            {!isViewingCurrentMonth && (
              <button
                type="button"
                className="btn-today-pill"
                onClick={handleGoToday}
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              className="nav-arrow-btn"
              onClick={handlePrevMonth}
              aria-label="Mes anterior"
            >
              <ChevronLeft size={26} />
            </button>
            <button
              type="button"
              className="nav-arrow-btn"
              onClick={handleNextMonth}
              aria-label="Mes siguiente"
            >
              <ChevronRight size={26} />
            </button>
          </div>
        </div>

        <div className="month-summary-strip">
          <span>
            {monthStats.count} {monthStats.count === 1 ? 'trabajo' : 'trabajos'} este mes
          </span>
          <strong>Total: {formatCurrency(monthStats.total)}</strong>
        </div>

        <div className="zoom-bar" role="group" aria-label="Tamaño de pantalla">
          <span className="zoom-bar-label">Tamaño:</span>
          <div className="zoom-bar-controls">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => handleChangeZoom(-1)}
              disabled={zoomScale <= 0.9}
              aria-label="Alejar"
            >
              <ZoomOut size={18} />
            </button>
            <button
              type="button"
              className="zoom-percent-btn"
              onClick={handleResetZoom}
              title="Restablecer tamaño normal"
            >
              {Math.round(zoomScale * 100)}%
            </button>
            <button
              type="button"
              className="zoom-btn"
              onClick={() => handleChangeZoom(1)}
              disabled={zoomScale >= 1.45}
              aria-label="Acercar"
            >
              <ZoomIn size={18} />
            </button>
          </div>
        </div>

        <div className="weekday-row" aria-hidden="true">
          {WEEKDAY_LETTERS.map((letter, idx) => (
            <div key={idx} className="weekday-cell">
              {letter}
            </div>
          ))}
        </div>
      </header>

      {/* Cuadrícula del calendario */}
      <main className="calendar-container">
        <div className="calendar-grid">
          {monthCells.map((cell, index) => {
            if (!cell.day || !cell.isoDate) {
              return <div key={`empty-${index}`} className="day-cell empty" />;
            }

            const dayEntries = entriesByDate.get(cell.isoDate) || [];
            const isToday = cell.isoDate === todayISO;
            const firstApt = dayEntries[0]?.apartment;
            const extraCount = dayEntries.length - 1;

            return (
              <button
                key={cell.isoDate}
                type="button"
                className={`day-cell ${isToday ? 'is-today' : ''} ${
                  dayEntries.length > 0 ? 'has-work' : ''
                }`}
                onClick={() => setSelectedDayISO(cell.isoDate)}
              >
                <span className={`day-number ${isToday ? 'today-circle' : ''}`}>
                  {cell.day}
                </span>

                {firstApt && (
                  <span className="work-pill">
                    <span className="work-pill-text">
                      {extraCount > 0 ? `${firstApt} +${extraCount}` : firstApt}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* Botonera inferior fija y grande */}
      <footer className="bottom-dock">
        <button
          type="button"
          className="btn-annotate-today"
          onClick={() =>
            setFormState({
              open: true,
              initialDate: todayISO,
              editingEntry: null,
            })
          }
        >
          <Plus size={24} strokeWidth={2.6} />
          <span>Anotar trabajo de hoy</span>
        </button>

        <div className="secondary-actions-row three-cols">
          <button
            type="button"
            className="btn-excel"
            onClick={() => setExportModalOpen(true)}
            disabled={exporting}
          >
            <FileSpreadsheet size={20} />
            <span>{exporting ? 'Generando...' : 'Excel'}</span>
          </button>

          <button
            type="button"
            className="btn-history"
            onClick={() => setHistoryOpen(true)}
          >
            <History size={20} />
            <span>Historial</span>
            {history.filter((h) => h.paymentStatus !== 'pagado').length > 0 && (
              <span className="history-count-badge">
                {history.filter((h) => h.paymentStatus !== 'pagado').length}
              </span>
            )}
          </button>

          <button
            type="button"
            className="btn-backup"
            onClick={() => setBackupOpen(true)}
          >
            <ShieldCheck size={20} />
            <span>Respaldo</span>
          </button>
        </div>
      </footer>

      {toast && (
        <div className="toast-banner" role="status">
          {toast}
        </div>
      )}

      {/* Modal de detalle del día */}
      {selectedDayISO && (
        <DayDetailModal
          isoDate={selectedDayISO}
          entries={entriesByDate.get(selectedDayISO) || []}
          onClose={() => setSelectedDayISO(null)}
          onAddNew={() => {
            const targetDate = selectedDayISO;
            setSelectedDayISO(null);
            setFormState({
              open: true,
              initialDate: targetDate,
              editingEntry: null,
            });
          }}
          onEdit={(entry) => {
            setSelectedDayISO(null);
            setFormState({
              open: true,
              initialDate: entry.date,
              editingEntry: entry,
            });
          }}
          onDelete={handleDeleteEntry}
        />
      )}

      {/* Modal de crear / editar registro */}
      {formState.open && (
        <WorkFormModal
          initialDate={formState.initialDate}
          editingEntry={formState.editingEntry}
          apartments={apartments}
          onAddApartment={handleAddApartment}
          onSave={handleSaveEntry}
          onClose={() =>
            setFormState({
              open: false,
              initialDate: todayISO,
              editingEntry: null,
            })
          }
        />
      )}

      {/* Modal de copia de seguridad */}
      {backupOpen && (
        <BackupModal
          entryCount={entries.length}
          onExportBackup={handleExportBackup}
          onRestoreBackup={handleRestoreBackup}
          onClose={() => setBackupOpen(false)}
        />
      )}

      {/* Modal de exportar a Excel (todo o por cliente) */}
      {exportModalOpen && (
        <ExportExcelModal
          year={viewYear}
          monthIndex={viewMonth}
          entries={entries}
          apartments={apartments}
          clients={clients}
          exporting={exporting}
          onExport={handleExportExcel}
          onSaveClient={handleSaveClient}
          onUpdateClient={handleUpdateClient}
          onDeleteClient={handleDeleteClient}
          onClose={() => setExportModalOpen(false)}
        />
      )}

      {/* Modal de historial y control de pagos */}
      {historyOpen && (
        <HistoryModal
          history={history}
          onUpdatePayment={handleUpdateHistoryPayment}
          onDeleteHistoryItem={handleDeleteHistoryItem}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {/* Modal de actualización disponible */}
      {updateInfo && (
        <div className="modal-backdrop" onClick={() => !updatingApp && setUpdateInfo(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Actualización disponible</h2>
                <p className="modal-subtitle">Nueva versión {updateInfo.version}</p>
              </div>
            </div>

            <p className="backup-info">
              Hay una versión más reciente de la aplicación. Tus datos y registros
              se conservarán intactos.
            </p>

            {updateInfo.notes && (
              <p className="entry-desc" style={{ marginBottom: 16 }}>
                {updateInfo.notes}
              </p>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="btn-cancel"
                disabled={updatingApp}
                onClick={() => setUpdateInfo(null)}
              >
                Más tarde
              </button>
              <button
                type="button"
                className="btn-save"
                disabled={updatingApp}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
                onClick={async () => {
                  setUpdatingApp(true);
                  try {
                    await downloadAndInstallUpdate(updateInfo.downloadUrl);
                  } catch {
                    showToast('No se pudo descargar la actualización');
                  } finally {
                    setUpdatingApp(false);
                  }
                }}
              >
                <Download size={20} />
                <span>{updatingApp ? 'Descargando...' : 'Actualizar ahora'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
