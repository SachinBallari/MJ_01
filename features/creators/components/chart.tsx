"use client";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useId } from "react";
export function TrendChart({
  points,
  second = false,
  label = "Earnings (₹)",
}: {
  points: { name: string; value: number; count?: number }[];
  second?: boolean;
  label?: string;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <div
      style={{ height: 240, minWidth: 0 }}
      role="img"
      aria-label={label + " over time"}
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        initialDimension={{ width: 640, height: 240 }}
      >
        <AreaChart
          data={points}
          margin={{ left: 0, right: 12, top: 10, bottom: 0 }}
        >
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#77ace1" stopOpacity={0.52} />
              <stop offset="100%" stopColor="#77ace1" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 12 }} width={52} />
          {second && (
            <YAxis
              yAxisId="sessions"
              orientation="right"
              allowDecimals={false}
            />
          )}
          <Tooltip />
          <Area
            isAnimationActive={false}
            type="monotone"
            name={label}
            dataKey="value"
            stroke="#2e689b"
            fill={"url(#" + id + ")"}
          />
          {second && (
            <Area
              isAnimationActive={false}
              yAxisId="sessions"
              type="monotone"
              name="Bookings"
              dataKey="count"
              stroke="#46652a"
              fill="transparent"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
