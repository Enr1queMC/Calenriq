import React from 'react';
import { joinTime12h, splitTime12h } from '../utils/dateTime';

interface TimePicker12hProps {
  label: string;
  value: string; // HH:mm 24h
  onChange: (newTime24: string) => void;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

export const TimePicker12h: React.FC<TimePicker12hProps> = ({
  label,
  value,
  onChange,
}) => {
  const { hour12, minute, period } = splitTime12h(value);

  const handleHourChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(joinTime12h(Number(e.target.value), minute, period));
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(joinTime12h(hour12, Number(e.target.value), period));
  };

  const handlePeriodChange = (newPeriod: 'AM' | 'PM') => {
    onChange(joinTime12h(hour12, minute, newPeriod));
  };

  return (
    <div className="time-picker-group">
      <label className="field-label">{label}</label>
      <div className="time-picker-row">
        <select
          className="time-select"
          value={hour12}
          onChange={handleHourChange}
          aria-label={`${label} hora`}
        >
          {HOURS_12.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <span className="time-colon">:</span>

        <select
          className="time-select"
          value={minute}
          onChange={handleMinuteChange}
          aria-label={`${label} minutos`}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>

        <div className="ampm-toggle" role="group" aria-label={`${label} a.m. o p.m.`}>
          <button
            type="button"
            className={`ampm-btn ${period === 'AM' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('AM')}
          >
            a.m.
          </button>
          <button
            type="button"
            className={`ampm-btn ${period === 'PM' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('PM')}
          >
            p.m.
          </button>
        </div>
      </div>
    </div>
  );
};
