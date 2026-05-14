'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Database, RefreshCw, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '@/lib/utils';

interface SalesRecord {
  id: number;
  year: number;
  quarter: number;
  metric_type: string;
  metric_name: string;
  unit: string;
  china_zone: string;
  china_zone_leader: string;
  region: string;
  position_type: string;
  person_name: string;
  dimension_type: string;
  dimension_name: string;
  target_value: number | null;
  actual_value: number | null;
  data_source: string;
  created_at: string;
  updated_at: string;
}

export default function DatabasePage() {
  const [data, setData] = useState<SalesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState<string>('year');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // 获取数据库数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/database?page=${page}&pageSize=${pageSize}&sortBy=${sortBy}&sortOrder=${sortOrder}`);
      const result = await res.json();
      if (result.success) {
        setData(result.data);
        setTotalCount(result.total);
      }
    } catch (error) {
      console.error('获取数据库数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, pageSize, sortBy, sortOrder]);

  // 导出CSV
  const exportCSV = () => {
    const headers = [
      '年份', '季度', '指标类型', '指标名称', '单位', '南北中国区', '南北中国区负责人',
      '大区', '职位类型', '姓名', '维度类型', '维度名称', '目标值', '实际值', '数据来源'
    ];
    const rows = data.map(d => [
      d.year, d.quarter, d.metric_type, d.metric_name, d.unit, d.china_zone, d.china_zone_leader,
      d.region, d.position_type, d.person_name, d.dimension_type, d.dimension_name,
      d.target_value ?? '', d.actual_value ?? '', d.data_source
    ]);
    
    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `database_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  // 排序处理
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const SortableHeader = ({ column, label }: { column: string; label: string }) => (
    <th 
      className="px-2 py-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider cursor-pointer hover:bg-slate-100"
      onClick={() => handleSort(column)}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortBy === column && (
          <span className="text-blue-600">{sortOrder === 'asc' ? '↑' : '↓'}</span>
        )}
      </div>
    </th>
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* 标题和操作栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Database className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-800">数据库</h1>
          <Badge variant="outline" className="text-sm">
            共 {totalCount} 条记录
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="h-4 w-4 mr-1" />
            刷新
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-1" />
            导出当前页
          </Button>
        </div>
      </div>

      {/* 数据表格 */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">#</th>
                  <SortableHeader column="year" label="年份" />
                  <SortableHeader column="quarter" label="季度" />
                  <SortableHeader column="metric_name" label="指标名称" />
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">单位</th>
                  <SortableHeader column="china_zone" label="南北中国区" />
                  <SortableHeader column="region" label="大区" />
                  <SortableHeader column="position_type" label="职位类型" />
                  <SortableHeader column="person_name" label="姓名" />
                  <SortableHeader column="dimension_type" label="维度类型" />
                  <SortableHeader column="dimension_name" label="维度名称" />
                  <SortableHeader column="target_value" label="目标值" />
                  <SortableHeader column="actual_value" label="实际值" />
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">达成率</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                      加载中...
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                      暂无数据
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => {
                    const rate = row.target_value && row.actual_value 
                      ? (row.actual_value / row.target_value * 100).toFixed(1)
                      : '-';
                    return (
                      <tr key={row.id || index} className="hover:bg-slate-50">
                        <td className="px-2 py-2 text-xs text-slate-500">
                          {(page - 1) * pageSize + index + 1}
                        </td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.year}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">Q{row.quarter}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.metric_name}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.unit}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.china_zone || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.region || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.position_type || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900 font-medium">{row.person_name || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.dimension_type || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.dimension_name || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900 text-right font-mono">
                          {formatNumber(row.target_value)}
                        </td>
                        <td className="px-2 py-2 text-xs text-slate-900 text-right font-mono">
                          {formatNumber(row.actual_value)}
                        </td>
                        <td className="px-2 py-2 text-xs text-right font-mono">
                          {rate !== '-' ? (
                            <span className={parseFloat(rate) >= 100 ? 'text-green-600 font-medium' : parseFloat(rate) >= 80 ? 'text-amber-600' : 'text-red-600'}>
                              {rate}%
                            </span>
                          ) : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 分页 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">每页显示</span>
          <select 
            value={pageSize} 
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="border rounded px-2 py-1 text-sm"
          >
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={200}>200</option>
          </select>
          <span className="text-sm text-slate-500">条记录</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            上一页
          </Button>
          <span className="text-sm text-slate-600">
            第 {page} / {totalPages} 页
          </span>
          <Button 
            variant="outline" 
            size="sm" 
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            下一页
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
