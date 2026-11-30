import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from './EmptyState';
import { formatDisplayDate } from '../utils/date';
import { getSlotLabel } from '../utils/readings';

const SLOT_SERIES = [
  {
    key: 'MORNING',
    label: getSlotLabel('MORNING'),
    color: '#1F3D2B',
    shape: 'circle',
  },
  {
    key: 'AFTER_BREAKFAST',
    label: getSlotLabel('AFTER_BREAKFAST'),
    color: '#B45309',
    shape: 'square',
    dashArray: '6 3',
  },
  {
    key: 'AFTER_LUNCH',
    label: getSlotLabel('AFTER_LUNCH'),
    color: '#0F766E',
    shape: 'diamond',
  },
  {
    key: 'AFTER_DINNER',
    label: getSlotLabel('AFTER_DINNER'),
    color: '#8C3B32',
    shape: 'triangle',
    dashArray: '2 3',
  },
];

function buildChartData(readings = []) {
  const byDate = new Map();

  for (const reading of readings) {
    if (!reading?.date || !reading?.slot || !Number.isFinite(reading.glucoseLevel)) {
      continue;
    }
    let entry = byDate.get(reading.date);
    if (!entry) {
      entry = {
        day: Number(reading.date.slice(8, 10)),
        date: reading.date,
      };
      byDate.set(reading.date, entry);
    }
    entry[reading.slot] = reading.glucoseLevel;
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function buildDayTicks(endDay) {
  if (!Number.isInteger(endDay) || endDay <= 1) {
    return [1];
  }
  if (endDay <= 5) {
    return Array.from({ length: endDay }, (_, i) => i + 1);
  }

  const step = Math.ceil((endDay - 1) / 4);
  const ticks = [];
  for (let d = 1; d <= endDay; d += step) {
    ticks.push(d);
  }
  if (ticks[ticks.length - 1] !== endDay) {
    if (endDay - ticks[ticks.length - 1] === 1 && ticks.length > 1) {
      ticks[ticks.length - 1] = endDay;
    } else {
      ticks.push(endDay);
    }
  }
  return ticks;
}

function formatAxisDay(yearMonth, day) {
  if (!yearMonth || !Number.isInteger(day)) return String(day);
  const full = formatDisplayDate(`${yearMonth}-${String(day).padStart(2, '0')}`);
  return full.replace(/ \d{4}$/, '');
}

function renderSlotShape({ cx, cy, color, shape }) {
  switch (shape) {
    case 'square':
      return (
        <rect
          x={cx - 4}
          y={cy - 4}
          width={8}
          height={8}
          rx={1.5}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.5}
        />
      );
    case 'diamond':
      return (
        <polygon
          points={`${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}`}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.5}
        />
      );
    case 'triangle':
      return (
        <polygon
          points={`${cx},${cy - 5} ${cx + 4.5},${cy + 4} ${cx - 4.5},${cy + 4}`}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.5}
        />
      );
    case 'circle':
    default:
      return (
        <circle
          cx={cx}
          cy={cy}
          r={4.25}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.5}
        />
      );
  }
}

function SlotLegendSwatch({ color, shape }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      {renderSlotShape({ cx: 7, cy: 7, color, shape })}
    </svg>
  );
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const validEntries = payload.filter(
    (item) => item?.value !== null && item?.value !== undefined && Number.isFinite(item.value),
  );
  if (validEntries.length === 0) {
    return null;
  }

  const dateStr = validEntries[0]?.payload?.date;
  const seriesByKey = Object.fromEntries(SLOT_SERIES.map((s) => [s.key, s]));

  return (
    <div className="rounded-xl border border-border-subtle bg-warm-white px-3.5 py-2.5 shadow-sm">
      <p className="font-heading text-xs font-semibold text-ink">
        {dateStr ? formatDisplayDate(dateStr) : 'Reading'}
      </p>
      <ul className="mt-1.5 space-y-1">
        {validEntries.map((entry) => {
          const meta = seriesByKey[entry.dataKey];
          return (
            <li
              key={entry.dataKey}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="flex items-center gap-1.5 text-ink-muted">
                <SlotLegendSwatch
                  color={meta?.color || entry.color}
                  shape={meta?.shape || 'circle'}
                />
                <span>{meta?.label || getSlotLabel(entry.dataKey)}</span>
              </span>
              <span className="font-heading font-semibold tabular-nums text-ink">
                {entry.value} <span className="font-body font-normal text-ink-muted">mg/dL</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * MonthlyGlucoseTrendChart — plots individual glucose readings across the
 * selected date's month-to-date window by meal slot without inventing missing days.
 */
export default function MonthlyGlucoseTrendChart({ report }) {
  const period = report?.period;
  const readings = Array.isArray(report?.readings) ? report.readings : [];
  const chartData = buildChartData(readings);

  const endDate = period?.endDate || '';
  const yearMonth = endDate.slice(0, 7);
  const endDay = Number(endDate.split('-')[2]) || 1;
  const dayTicks = buildDayTicks(endDay);
  const xDomain = endDay <= 1 ? [0.5, 1.5] : [1, endDay];

  return (
    <section
      aria-labelledby="monthly-trend-heading"
      className="rounded-2xl border border-border-subtle bg-warm-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-border-subtle pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="monthly-trend-heading"
              className="font-heading text-base font-semibold text-ink"
            >
              Month-to-date glucose trend
            </h2>
            {period?.label && (
              <span className="w-fit rounded-full bg-sand/65 px-2.5 py-0.5 text-xs font-medium text-forest">
                {period.label}
              </span>
            )}
          </div>
          {period?.startDate && period?.endDate && (
            <p className="mt-1 text-xs text-ink-muted">
              {formatDisplayDate(period.startDate)} – {formatDisplayDate(period.endDate)}
              {readings.length > 0
                ? ` · ${readings.length} individual reading${readings.length === 1 ? '' : 's'}`
                : ''}
            </p>
          )}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No readings in this month-to-date period"
            description="Individual glucose readings recorded within this period will appear here by daily slot."
          />
        </div>
      ) : (
        <>
          {/* Slot Legend */}
          <div
            className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"
            aria-label="Reading slots legend"
          >
            {SLOT_SERIES.map((series) => (
              <div
                key={series.key}
                className="flex items-center gap-1.5 text-xs font-medium text-ink-muted"
              >
                <SlotLegendSwatch color={series.color} shape={series.shape} />
                <span>{series.label}</span>
              </div>
            ))}
          </div>

          {/* Chart Canvas */}
          <div
            role="img"
            aria-label={`Month-to-date glucose trend chart for ${period?.label || 'the selected period'} showing ${readings.length} individual reading${readings.length === 1 ? '' : 's'}`}
            className="mt-4 h-64 w-full min-w-0 sm:h-72"
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={220}>
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 14, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="#E5E1D8"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  type="number"
                  domain={xDomain}
                  ticks={dayTicks}
                  interval="preserveStartEnd"
                  allowDecimals={false}
                  tickFormatter={(day) => formatAxisDay(yearMonth, Number(day))}
                  tick={{ fill: '#667085', fontSize: 12 }}
                  axisLine={{ stroke: '#E5E1D8' }}
                  tickLine={false}
                  padding={{ left: 10, right: 10 }}
                />
                <YAxis
                  domain={[
                    (dataMin) => Math.max(40, Math.floor((dataMin - 15) / 10) * 10),
                    (dataMax) => Math.min(600, Math.ceil((dataMax + 15) / 10) * 10),
                  ]}
                  allowDecimals={false}
                  width={42}
                  tick={{ fill: '#667085', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<TrendTooltip />}
                  cursor={{ stroke: '#E8DCC4', strokeWidth: 1.5 }}
                />
                {SLOT_SERIES.map((series) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.label}
                    stroke={series.color}
                    strokeWidth={2}
                    strokeOpacity={0.78}
                    strokeDasharray={series.dashArray}
                    connectNulls
                    isAnimationActive={false}
                    dot={(dotProps) => {
                      if (
                        dotProps.value === null ||
                        dotProps.value === undefined ||
                        !Number.isFinite(dotProps.cx) ||
                        !Number.isFinite(dotProps.cy)
                      ) {
                        return null;
                      }
                      return (
                        <g key={`dot-${series.key}-${dotProps.index}`}>
                          {renderSlotShape({
                            cx: dotProps.cx,
                            cy: dotProps.cy,
                            color: series.color,
                            shape: series.shape,
                          })}
                        </g>
                      );
                    }}
                    activeDot={{
                      r: 6,
                      fill: series.color,
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}
