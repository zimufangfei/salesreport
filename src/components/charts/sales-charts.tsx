/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, ComposedChart, Area, LabelList, ReferenceLine } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatNumber, formatRate, formatCurrency, getAchievementRating, getPerformanceGrade, type MetricType, MetricTypeLabels } from '@/types/sales';

interface ChartData {
  name: string;
  target: number;
  actual: number;
  rate: number;
}

interface QuarterData {
  quarter: number;
  target: number;
  actual: number;
  rate: number;
}

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

// 目标与业绩对比柱状图
export function TargetActualChart({ data, title }: { data: ChartData[]; title: string }) {
  // 计算Y轴标签的最大宽度
  const maxValue = Math.max(...data.map(d => Math.max(d.target, d.actual)), 1);
  const yAxisWidth = maxValue >= 10000 ? 50 : maxValue >= 1000 ? 45 : 40;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm sm:text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 25, right: 5, left: 5, bottom: 5 }} barCategoryGap="15%">
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-20} textAnchor="end" height={45} />
            <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => formatNumber(v)} width={yAxisWidth} />
            <Tooltip
              formatter={(value: number, name: string) => [formatNumber(value), name === 'target' ? '目标' : '业绩']}
              labelFormatter={(label) => `${label}`}
            />
            <Legend formatter={(value) => value === 'target' ? '目标' : '业绩'} wrapperStyle={{ fontSize: '10px' }} />
            <Bar dataKey="target" fill="#94a3b8" name="target" radius={[4, 4, 0, 0]} barSize={16}>
              <LabelList position="top" style={{ fontSize: 8, fill: '#64748b' }} formatter={(v: number) => formatNumber(v)} />
            </Bar>
            <Bar dataKey="actual" fill="#3b82f6" name="actual" radius={[4, 4, 0, 0]} barSize={16}>
              <LabelList position="top" style={{ fontSize: 8, fill: '#3b82f6' }} formatter={(v: number) => formatNumber(v)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// 达成率横向柱状图（带绩效等级标注）
export function AchievementRateChart({ data, title }: { data: ChartData[]; title: string }) {
  const chartData = data.map(d => {
    const grade = getPerformanceGrade(d.rate);
    return {
      ...d,
      ratePercent: Math.min(d.rate * 100, 150),
      originalRate: d.rate * 100,
      fill: d.rate >= 1.25 ? '#9333ea' : d.rate >= 1.05 ? '#22c55e' : d.rate >= 0.85 ? '#3b82f6' : d.rate >= 0.65 ? '#f97316' : '#ef4444',
      grade: grade.grade,
      gradeLabel: grade.label,
      gradeColor: grade.color,
    };
  }).sort((a, b) => b.originalRate - a.originalRate);

  // 计算Y轴标签的最大宽度
  const maxNameLength = Math.max(...chartData.map(d => d.name?.length || 0), 0);
  const yAxisWidth = Math.max(60, Math.min(100, maxNameLength * 10 + 10));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm sm:text-base">{title + '（%）'}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 35 + 40)}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 5, right: 50, left: 5, bottom: 5 }}
            barCategoryGap="10%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis type="number" domain={[0, 150]} tick={{ fontSize: 9 }} tickFormatter={(v) => `${v}%`} />
            <YAxis 
              type="category" 
              dataKey="name" 
              tick={{ fontSize: 9 }} 
              width={yAxisWidth}
              interval={0}
            />
            <Tooltip
              formatter={(value: number, name: string, props: any) => {
                const payload = props?.payload;
                if (name === 'ratePercent' && payload) {
                  return [`${payload.originalRate?.toFixed(1) ?? value}% (${payload.grade ?? ''}-${payload.gradeLabel ?? ''})`, '达成率'];
                }
                return [value, name];
              }}
              labelFormatter={(label) => `${label}`}
            />
            <ReferenceLine x={100} stroke="#ef4444" strokeDasharray="5 5" strokeWidth={2} label={{ value: '100%', position: 'top', fill: '#ef4444', fontSize: 9 }} />
            <Bar dataKey="ratePercent" radius={[0, 4, 4, 0]} barSize={16}>
              <LabelList
                position="right"
                style={{ fontSize: 8, fill: '#374151' }}
                formatter={(v: number) => {
                  const rate = Math.round(v);
                  return `${rate}%`;
                }}
              />
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// 季度趋势图
export function QuarterTrendChart({ data, title }: { data: QuarterData[]; title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="quarter" tickFormatter={(v) => `Q${v}`} tick={{ fontSize: 12 }} />
            <YAxis yAxisId="left" tick={{ fontSize: 12 }} tickFormatter={(v) => formatNumber(v)} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} domain={[0, 150]} tickFormatter={(v) => `${v}%`} />
            <Tooltip 
              formatter={(value: number, name: string) => {
                if (name === 'rate') return [`${(value * 100).toFixed(1)}%`, '达成率'];
                return [formatNumber(value), name === 'target' ? '目标' : '业绩'];
              }}
              labelFormatter={(label) => `Q${label}`}
            />
            <Legend />
            <Bar yAxisId="left" dataKey="target" fill="#94a3b8" name="目标" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="left" dataKey="actual" fill="#3b82f6" name="业绩" radius={[4, 4, 0, 0]} />
            <Line yAxisId="right" type="monotone" dataKey="rate" stroke="#f59e0b" strokeWidth={2} name="达成率" dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// 季度占比饼图
export function QuarterShareChart({ data, title }: { data: QuarterData[]; title: string }) {
  const pieData = data.map(d => ({
    name: `Q${d.quarter}`,
    value: d.target,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {pieData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number) => [formatNumber(value), '目标']} />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// KPI 卡片
export function KPICards({ data, metricType }: { 
  data: { target: number; actual: number; rate: number; ytdTarget?: number; ytdActual?: number; ytdRate?: number };
  metricType: MetricType;
}) {
  const rating = getAchievementRating(data.rate);
  
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Card>
        <CardContent className="pt-4">
          <div className="text-sm text-muted-foreground">目标</div>
          <div className="text-2xl font-bold">{formatNumber(data.target)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-4">
          <div className="text-sm text-muted-foreground">业绩</div>
          <div className="text-2xl font-bold text-blue-600">{formatNumber(data.actual)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-4">
          <div className="text-sm text-muted-foreground">达成率</div>
          <div className={`text-2xl font-bold ${rating.color}`}>
            {formatRate(data.rate)}
          </div>
          <div className={`text-xs ${rating.color}`}>{rating.label}</div>
        </CardContent>
      </Card>
      {data.ytdTarget !== undefined && (
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">年度累计达成率</div>
            <div className="text-2xl font-bold">
              {data.ytdRate !== undefined ? formatRate(data.ytdRate) : '-'}
            </div>
            <div className="text-xs text-muted-foreground">
              {formatNumber(data.ytdActual ?? 0)} / {formatNumber(data.ytdTarget ?? 0)}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// 排名图表
export function RankingChart({ data, title, sortBy }: { 
  data: { rank: number; name: string; actual: number; target: number; rate: number }[];
  title: string;
  sortBy: 'achievement' | 'actual';
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          按{sortBy === 'achievement' ? '达成率' : '业绩'}排名
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={Math.max(data.length * 40, 200)}>
          <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 60, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={(v) => sortBy === 'achievement' ? `${v}%` : formatNumber(v)} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={55} />
            <Tooltip 
              formatter={(value: number, name: string) => {
                if (name === 'rate') return [`${(value * 100).toFixed(1)}%`, '达成率'];
                return [formatNumber(value), name === 'target' ? '目标' : '业绩'];
              }}
            />
            <Bar 
              dataKey={sortBy === 'achievement' ? 'rate' : 'actual'} 
              radius={[0, 4, 4, 0]}
              fill="#3b82f6"
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={sortBy === 'achievement' 
                    ? (entry.rate >= 1 ? '#22c55e' : entry.rate >= 0.8 ? '#eab308' : '#ef4444')
                    : '#3b82f6'
                  } 
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
