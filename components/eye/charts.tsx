'use client'

import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { EyeData } from '@/lib/eye'

const tooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--popover-foreground)',
}

export function TrendChart({ data }: { data: EyeData['trend'] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Daily attempts and pass rate over the last 21 days">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} interval={3} />
          <YAxis yAxisId="l" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
          <YAxis yAxisId="r" orientation="right" domain={[0, 100]} hide />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
          <Bar yAxisId="l" dataKey="attempts" name="Attempts" fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Area
            yAxisId="r"
            type="monotone"
            dataKey="passRate"
            name="Pass rate %"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="var(--primary)"
            fillOpacity={0.08}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

const GRADE_COLOR: Record<string, string> = {
  A: 'var(--primary)',
  B: 'var(--primary)',
  C: 'var(--muted-foreground)',
  D: 'var(--stale)',
  F: 'var(--destructive)',
}

export function GradeChart({ data }: { data: EyeData['grades'] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Grade distribution">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="grade" tick={{ fontSize: 12, fill: 'var(--foreground)', fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
          <Bar dataKey="count" name="Attempts" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.grade} fill={GRADE_COLOR[d.grade]} fillOpacity={d.grade === 'B' ? 0.6 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
