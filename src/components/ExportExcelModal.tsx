import React, { useMemo, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ClientGroup, WorkEntry } from '../types';
import { formatCurrency, MONTH_NAMES_TITLE } from '../utils/dateTime';

interface ExportExcelModalProps {
  year: number;
  monthIndex: number;
  entries: WorkEntry[];
  apartments: string[];
  clients: ClientGroup[];
  exporting: boolean;
  onExport: (options?: { apartments?: string[]; clientName?: string }) => Promise<void>;
  onSaveClient: (name: string, apartments: string[]) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ExportExcelModal: React.FC<ExportExcelModalProps> = ({
  year,
  monthIndex,
  entries,
  apartments,
  clients,
  exporting,
  onExport,
  onSaveClient,
  onDeleteClient,
  onClose,
}) => {
  const monthTitle = MONTH_NAMES_TITLE[monthIndex];
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;

  const monthEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(monthPrefix)),
    [entries, monthPrefix]
  );

  // Combinar apartamentos guardados con cualquier apartamento usado en el mes
  const allApartments = useMemo(() => {
    const set = new Set(apartments);
    for (const e of monthEntries) {
      set.add(e.apartment);
    }
    return Array.from(set);
  }, [apartments, monthEntries]);

  const [selectedApts, setSelectedApts] = useState<string[]>([]);
  const [newClientName, setNewClientName] = useState('');
  const [showSaveClient, setShowSaveClient] = useState(false);

  const fullStats = useMemo(() => {
    const total = monthEntries.reduce((s, e) => s + e.amount, 0);
    return { count: monthEntries.length, total };
  }, [monthEntries]);

  const filteredStats = useMemo(() => {
    if (selectedApts.length === 0) return { count: 0, total: 0 };
    const set = new Set(selectedApts);
    let count = 0;
    let total = 0;
    for (const e of monthEntries) {
      if (set.has(e.apartment)) {
        count += 1;
        total += e.amount;
      }
    }
    return { count, total };
  }, [monthEntries, selectedApts]);

  const toggleApartment = (apt: string) => {
    setSelectedApts((prev) =>
      prev.includes(apt) ? prev.filter((a) => a !== apt) : [...prev, apt]
    );
  };

  const handleSaveClientGroup = async () => {
    const cleaned = newClientName.trim();
    if (!cleaned || selectedApts.length === 0) return;
    await onSaveClient(cleaned, selectedApts);
    setNewClientName('');
    setShowSaveClient(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Exportar a Excel</h2>
            <p className="modal-subtitle">
              {monthTitle} {year}
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={26} />
          </button>
        </div>

        {/* Opción 1: Todo el mes */}
        <button
          type="button"
          className="btn-excel-full"
          disabled={exporting}
          onClick={() => onExport()}
        >
          <FileSpreadsheet size={22} />
          <div className="btn-excel-text">
            <span>Exportar todo el mes</span>
            <small>
              {fullStats.count} {fullStats.count === 1 ? 'trabajo' : 'trabajos'} ·{' '}
              {formatCurrency(fullStats.total)}
            </small>
          </div>
        </button>

        {/* Opción 2: Clientes guardados */}
        {clients.length > 0 && (
          <div className="export-section">
            <h3 className="section-heading">
              <Users size={18} /> Por cliente guardado
            </h3>
            <div className="client-list">
              {clients.map((client) => {
                const set = new Set(client.apartments);
                const matching = monthEntries.filter((e) => set.has(e.apartment));
                const total = matching.reduce((s, e) => s + e.amount, 0);

                return (
                  <div key={client.id} className="client-card">
                    <button
                      type="button"
                      className="client-export-btn"
                      disabled={exporting}
                      onClick={() =>
                        onExport({
                          apartments: client.apartments,
                          clientName: client.name,
                        })
                      }
                    >
                      <div className="client-info">
                        <strong>{client.name}</strong>
                        <span>{client.apartments.join(', ')}</span>
                        <small>
                          {matching.length}{' '}
                          {matching.length === 1 ? 'trabajo' : 'trabajos'} ·{' '}
                          {formatCurrency(total)}
                        </small>
                      </div>
                      <span className="client-go-badge">Enviar</span>
                    </button>
                    <button
                      type="button"
                      className="client-del-btn"
                      aria-label={`Eliminar cliente ${client.name}`}
                      onClick={() => onDeleteClient(client.id)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Opción 3: Elegir apartamentos manualmente */}
        <div className="export-section">
          <h3 className="section-heading">Elegir apartamentos para enviar</h3>
          <div className="apt-chips">
            {allApartments.map((apt) => {
              const active = selectedApts.includes(apt);
              return (
                <button
                  key={apt}
                  type="button"
                  className={`apt-chip ${active ? 'selected' : ''}`}
                  onClick={() => toggleApartment(apt)}
                >
                  {active && <Check size={16} />}
                  {apt}
                </button>
              );
            })}
          </div>

          {selectedApts.length > 0 && (
            <div className="selected-export-box">
              <div className="selected-stats-row">
                <span>
                  {filteredStats.count}{' '}
                  {filteredStats.count === 1 ? 'trabajo' : 'trabajos'}
                </span>
                <strong>Total: {formatCurrency(filteredStats.total)}</strong>
              </div>

              <button
                type="button"
                className="btn-excel-selected"
                disabled={exporting}
                onClick={() => onExport({ apartments: selectedApts })}
              >
                <FileSpreadsheet size={20} />
                <span>
                  {exporting
                    ? 'Generando...'
                    : `Exportar seleccionados (${selectedApts.length})`}
                </span>
              </button>

              {!showSaveClient ? (
                <button
                  type="button"
                  className="btn-save-client-link"
                  onClick={() => setShowSaveClient(true)}
                >
                  <UserPlus size={18} /> Guardar esta selección como cliente
                </button>
              ) : (
                <div className="new-apt-row">
                  <input
                    type="text"
                    className="large-input"
                    placeholder="Nombre (ej. Santiago)"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleSaveClientGroup}
                  >
                    Guardar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
