import { useState } from 'react';
import { formatCurrency, formatDate, formatQty } from '../utils/format';
import { UnitType } from '../types';

export interface DailySalesPoint {
  date: string;
  total: number;
}

export function Sales30DaysChart({ data }: { data: DailySalesPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.total), 1000);
  const total30 = data.reduce((sum, d) => sum + d.total, 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-[#2C1A10] tabular-nums">
          {formatCurrency(total30)}
        </span>
        <span className="text-xs text-[#6D5443]">
          {hoveredIdx !== null && data[hoveredIdx]
            ? `${formatDate(data[hoveredIdx].date)} · ${formatCurrency(data[hoveredIdx].total)}`
            : 'Tap or hover any bar'}
        </span>
      </div>

      <div className="relative h-44 w-full select-none">
        <div className="flex h-full items-end gap-[3px] border-b border-[#E6DACA] pb-1">
          {data.map((point, idx) => {
            const pct = maxVal > 0 ? (point.total / maxVal) * 100 : 0;
            const barH = point.total > 0 ? Math.max(pct, 6) : 2;
            const isHovered = hoveredIdx === idx;
            return (
              <button
                key={point.date}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                title={`${formatDate(point.date)}: ${formatCurrency(point.total)}`}
                className="group flex h-full flex-1 flex-col justify-end focus:outline-none"
                aria-label={`${formatDate(point.date)} ${formatCurrency(point.total)}`}
              >
                <div
                  style={{ height: `${barH}%` }}
                  className={`w-full rounded-t-[3px] transition-colors ${
                    point.total === 0
                      ? 'bg-[#EDE4D8]'
                      : isHovered
                        ? 'bg-[#4A2810]'
                        : 'bg-[#7C471E] group-hover:bg-[#633715]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex justify-between font-mono text-[11px] text-[#6D5443] tabular-nums">
        <span>{data[0] ? formatDate(data[0].date) : ''}</span>
        <span>{data[Math.floor(data.length / 2)] ? formatDate(data[Math.floor(data.length / 2)].date) : ''}</span>
        <span>{data[data.length - 1] ? formatDate(data[data.length - 1].date) : ''}</span>
      </div>
    </div>
  );
}

export interface RankedShopPoint {
  shopId: string;
  shopName: string;
  totalSales: number;
}

export function TopShopsChart({ data }: { data: RankedShopPoint[] }) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-[#6D5443]">No shop sales recorded yet.</p>;
  }
  const maxVal = Math.max(...data.map((d) => d.totalSales), 1);

  return (
    <div className="space-y-3.5">
      {data.map((shop, idx) => {
        const pct = Math.max(4, Math.round((shop.totalSales / maxVal) * 100));
        return (
          <div key={shop.shopId}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium text-[#2C1A10]">
                {idx + 1}. {shop.shopName}
              </span>
              <span className="shrink-0 font-mono text-xs font-semibold text-[#2C1A10] tabular-nums">
                {formatCurrency(shop.totalSales)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4EDE3]">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-[#7C471E] transition-all duration-300"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface RankedProductPoint {
  productId: string;
  productName: string;
  unitType: UnitType;
  totalQty: number;
  totalAmount: number;
}

export function TopProductsChart({ data }: { data: RankedProductPoint[] }) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-[#6D5443]">No product sales recorded yet.</p>;
  }
  const maxVal = Math.max(...data.map((d) => d.totalAmount), 1);

  return (
    <div className="space-y-3.5">
      {data.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.totalAmount / maxVal) * 100));
        return (
          <div key={item.productId}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <div className="min-w-0 truncate">
                <span className="font-medium text-[#2C1A10]">
                  {idx + 1}. {item.productName}
                </span>
                <span className="ml-2 font-mono text-xs text-[#6D5443] tabular-nums">
                  {formatQty(item.totalQty, item.unitType)}
                </span>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold text-[#2C1A10] tabular-nums">
                {formatCurrency(item.totalAmount)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4EDE3]">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-[#B45309] transition-all duration-300"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
