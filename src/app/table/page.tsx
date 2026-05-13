'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { 
  MetricTypeLabels, DimensionTypeLabels,
  type MetricType, type DimensionType,
  formatNumber, formatRate, getAchievementRating, getCurrentQuarter
} from '@/types/sales';
import { ArrowLeft, Loader2, Search, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface SalesDataItem {
  id: number;
  year: number;
  quarter: number;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  target_value: number;
  actual_value: number;
  created_at: string;
  updated_at: string;
}

export default function DataTablePage() {
  const [year, setYear] = useState<number | null>(null);
  const [quarter, setQuarter] = useState<number | null>(null);
  const [metricType, setMetricType] = useState<MetricType | null>(null);
  const [dimensionType, setDimensionType] = useState<DimensionType | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [page, setPage] = useState(0);
  const pageSize = 20;

  // 获取销售数据
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (year) params.append('year', String(year));
        if (quarter) params.append('quarter', String(quarter));
        if (metricType) params.append('metric_type', metricType);
        if (dimensionType) params.append('dimension_type', dimensionType);

        const res = await fetch(`/api/sales/data?${params.toString()}`);
        const data = await res.json();
        setSalesData(data.data || []);
      } catch (error) {
        console.error('获取数据失败:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [year, quarter, metricType, dimensionType]);

  // 过滤数据
  const filteredData = salesData.filter(item => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      item.dimension_name.toLowerCase().includes(term) ||
      MetricTypeLabels[item.metric_type].toLowerCase().includes(term) ||
      DimensionTypeLabels[item.dimension_type].toLowerCase().includes(term)
    );
  });

  // 排序
  const sortedData = [...filteredData].sort((a, b) => {
    // 按年份、季度、维度类型排序
    if (a.year !== b.year) return b.year - a.year;
    if (a.quarter !== b.quarter) return b.quarter - a.quarter;
    if (a.dimension_type !== b.dimension_type) {
      const order = ['china', 'china_zone', 'region', 'province', 'person'];
      return order.indexOf(a.dimension_type) - order.indexOf(b.dimension_type);
    }
    return a.dimension_name.localeCompare(b.dimension_name);
  });

  // 分页
  const paginatedData = sortedData.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(sortedData.length / pageSize);

  // 导出 CSV
  const exportCSV = () => {
    const headers = ['年份', '季度', '指标类型', '维度类型', '维度名称', '目标', '业绩', '达成率'];
    const rows = sortedData.map(item => [
      item.year,
      `Q${item.quarter}`,
      MetricTypeLabels[item.metric_type],
      DimensionTypeLabels[item.dimension_type],
      item.dimension_name,
      item.target_value,
      item.actual_value,
      item.target_value > 0 ? (item.actual_value / item.target_value * 100).toFixed(1) + '%' : '0%',
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales_data_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const yearOptions = [2024, 2023, 2022, 2021];
  const metricOptions: MetricType[] = ['hospital_implant', 'new_hospital', 'channel_sales'];
  const dimensionOptions: DimensionType[] = ['china', 'china_zone', 'region', 'province', 'person'];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 顶部导航 */}
      <header className="bg-white border-b sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/"><ArrowLeft className="h-4 w-4 mr-1" />返回</Link>
              </Button>
              <h1 className="text-xl font-bold text-slate-800">数据表格</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* 筛选器 */}
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">年份:</span>
                <Select 
                  value={year ? String(year) : 'all'} 
                  onValueChange={(v) => setYear(v === 'all' ? null : Number(v))}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="全部" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部</SelectItem>
                    {yearOptions.map(y => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">季度:</span>
                <Select 
                  value={quarter ? String(quarter) : 'all'} 
                  onValueChange={(v) => setQuarter(v === 'all' ? null : Number(v))}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue placeholder="全部" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部</SelectItem>
                    {[1, 2, 3, 4].map(q => (
                      <SelectItem key={q} value={String(q)}>Q{q}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">指标:</span>
                <Select 
                  value={metricType || 'all'} 
                  onValueChange={(v) => setMetricType(v === 'all' ? null : v as MetricType)}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="全部" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部</SelectItem>
                    {metricOptions.map(m => (
                      <SelectItem key={m} value={m}>{MetricTypeLabels[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">维度:</span>
                <Select 
                  value={dimensionType || 'all'} 
                  onValueChange={(v) => setDimensionType(v === 'all' ? null : v as DimensionType)}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="全部" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部</SelectItem>
                    {dimensionOptions.map(d => (
                      <SelectItem key={d} value={d}>{DimensionTypeLabels[d]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="搜索..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="max-w-xs"
                />
              </div>

              <Button onClick={exportCSV} variant="outline" size="sm">
                <Download className="h-4 w-4 mr-1" />
                导出 CSV
              </Button>

              {loading && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">加载中...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 数据表格 */}
        <Card>
          <CardHeader>
            <CardTitle>
              销售数据 
              <span className="text-sm font-normal text-muted-foreground ml-2">
                共 {sortedData.length} 条记录
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>年份</TableHead>
                  <TableHead>季度</TableHead>
                  <TableHead>指标类型</TableHead>
                  <TableHead>维度类型</TableHead>
                  <TableHead>维度名称</TableHead>
                  <TableHead className="text-right">目标</TableHead>
                  <TableHead className="text-right">业绩</TableHead>
                  <TableHead className="text-right">达成率</TableHead>
                  <TableHead>状态</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedData.map((item) => {
                  const rate = item.target_value > 0 ? item.actual_value / item.target_value : 0;
                  const rating = getAchievementRating(rate);
                  
                  return (
                    <TableRow key={item.id}>
                      <TableCell>{item.year}</TableCell>
                      <TableCell>Q{item.quarter}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{MetricTypeLabels[item.metric_type]}</Badge>
                      </TableCell>
                      <TableCell>{DimensionTypeLabels[item.dimension_type]}</TableCell>
                      <TableCell className="font-medium">{item.dimension_name}</TableCell>
                      <TableCell className="text-right">{formatNumber(item.target_value)}</TableCell>
                      <TableCell className="text-right">{formatNumber(item.actual_value)}</TableCell>
                      <TableCell className={`text-right font-bold ${rating.color}`}>
                        {formatRate(rate)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={rating.color}>
                          {rating.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* 分页 */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  显示 {page * pageSize + 1} - {Math.min((page + 1) * pageSize, sortedData.length)} 条，
                  共 {sortedData.length} 条
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(Math.max(0, page - 1))}
                    disabled={page === 0}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm">
                    第 {page + 1} / {totalPages} 页
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
