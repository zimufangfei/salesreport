'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Database, RefreshCw, Download, ChevronLeft, ChevronRight, ChevronDown, Filter, X, Lock, KeyRound, Pencil, Trash2, PencilIcon } from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import { PageNavigation } from '@/components/ui/page-navigation';
import { ChangePasswordDialog } from '@/components/ui/change-password-dialog';

interface SalesRecord {
  id: number;
  year: number;
  quarter: string;
  metric_type: string;
  metric_name: string;
  unit: string;
  china_zone: string;
  china_zone_leader: string;
  region: string;
  position_type: string;
  person_name: string;
  employee_id: string | null;
  dimension_type: string;
  dimension_name: string;
  target_value: number | null;
  actual_value: number | null;
  data_source: string;
  created_at: string;
  updated_at: string;
}

interface FilterOptions {
  years: number[];
  quarters: number[];
  metric_names: string[];
  china_zones: string[];
  regions: string[];
  position_types: string[];
  person_names: string[];
  dimension_types: string[];
}

export default function DatabasePage() {
  // 密码验证状态
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  
  // 从 localStorage 读取密码，如果没有则使用默认密码
  const getStoredPassword = () => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('database_password');
      return stored || '226230';
    }
    return '226230';
  };
  
  const [currentPassword, setCurrentPassword] = useState(getStoredPassword);
  const [showChangePassword, setShowChangePassword] = useState(false);
  
  // 修改密码处理函数
  const handleChangePassword = (oldPassword: string, newPassword: string): boolean => {
    if (oldPassword !== currentPassword) {
      return false;
    }
    setCurrentPassword(newPassword);
    localStorage.setItem('database_password', newPassword);
    return true;
  };
  
  // 编辑记录处理
  const handleEdit = (record: SalesRecord) => {
    setEditingRecord({ ...record });
    setShowEditDialog(true);
  };

  const handleSaveEdit = async () => {
    if (!editingRecord) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/database/${editingRecord.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingRecord),
      });
      const result = await response.json();
      if (result.success) {
        setShowEditDialog(false);
        setEditingRecord(null);
        fetchData();
      } else {
        alert('保存失败: ' + (result.error || '未知错误'));
      }
    } catch (error) {
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 删除记录处理
  const handleDelete = (record: SalesRecord) => {
    setDeletingRecord(record);
    setDeletePassword('');
    setDeletePasswordError('');
    setShowDeleteDialog(true);
  };

  const handleConfirmDelete = async () => {
    if (deletePassword !== currentPassword) {
      setDeletePasswordError('密码错误');
      return;
    }
    if (!deletingRecord) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/database/${deletingRecord.id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        setShowDeleteDialog(false);
        setDeletingRecord(null);
        setDeletePassword('');
        fetchData();
      } else {
        alert('删除失败: ' + (result.error || '未知错误'));
      }
    } catch (error) {
      alert('删除失败');
    } finally {
      setDeleting(false);
    }
  };
  
  const [data, setData] = useState<SalesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState<string>('year');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // 筛选状态
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    years: [],
    quarters: [],
    metric_names: [],
    china_zones: [],
    regions: [],
    position_types: [],
    person_names: [],
    dimension_types: []
  });
  
  const [filters, setFilters] = useState<{
    year: string;
    quarter: string;
    metric_name: string;
    china_zone: string;
    region: string;
    position_type: string;
    person_name: string;
    dimension_type: string;
  }>({
    year: '',
    quarter: '',
    metric_name: '',
    china_zone: '',
    region: '',
    position_type: '',
    person_name: '',
    dimension_type: ''
  });

  // 编辑和删除状态
  const [editingRecord, setEditingRecord] = useState<SalesRecord | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<SalesRecord | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePasswordError, setDeletePasswordError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // 密码验证处理
  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === currentPassword) {
      setIsAuthenticated(true);
      setPasswordError('');
    } else {
      setPasswordError('密码错误，请重新输入');
    }
  };

  // 获取筛选选项
  const fetchFilterOptions = async () => {
    try {
      const res = await fetch('/api/database/options');
      const result = await res.json();
      if (result.success) {
        setFilterOptions(result.data);
      }
    } catch (error) {
      console.error('获取筛选选项失败:', error);
    }
  };

  // 获取数据库数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        sortBy,
        sortOrder
      });
      
      // 添加筛选参数
      Object.entries(filters).forEach(([key, value]) => {
        if (value) {
          params.append(key, value);
        }
      });
      
      const res = await fetch(`/api/database?${params}`);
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
    if (isAuthenticated) {
      fetchFilterOptions();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchData();
    }
  }, [isAuthenticated, page, pageSize, sortBy, sortOrder, filters]);

  // 清除所有筛选
  const clearAllFilters = () => {
    setFilters({
      year: '',
      quarter: '',
      metric_name: '',
      china_zone: '',
      region: '',
      position_type: '',
      person_name: '',
      dimension_type: ''
    });
    setPage(1);
  };

  // 检查是否有激活的筛选
  const hasActiveFilters = Object.values(filters).some(v => v !== '');

  // 导出CSV - 导出当前页
  const exportCurrentPage = () => {
    const headers = [
      '年份', '季度', '指标类型', '指标名称', '单位', '南北中国区', '南北中国区负责人',
      '大区', '职位类型', '姓名', '工号', '目标值', '实际值', '数据来源'
    ];
    const rows = data.map(d => [
      d.year, d.quarter, d.metric_type, d.metric_name, d.unit, d.china_zone, d.china_zone_leader,
      d.region, d.position_type, d.person_name, d.employee_id || '',
      d.target_value ?? '', d.actual_value ?? '', d.data_source
    ]);
    
    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `database_current_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 导出CSV - 导出所有页
  const exportAllData = async () => {
    try {
      // 获取所有数据
      const params = new URLSearchParams();
      params.set('pageSize', String(totalCount));
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      if (sortBy) {
        params.set('sortBy', sortBy);
        params.set('sortOrder', sortOrder);
      }
      
      const res = await fetch(`/api/database?${params}`);
      const json = await res.json();
      const allData = json.data || [];
      
      const headers = [
        '年份', '季度', '指标类型', '指标名称', '单位', '南北中国区', '南北中国区负责人',
        '大区', '职位类型', '姓名', '工号', '目标值', '实际值', '数据来源'
      ];
      const rows = allData.map((d: SalesRecord) => [
        d.year, d.quarter, d.metric_type, d.metric_name, d.unit, d.china_zone, d.china_zone_leader,
        d.region, d.position_type, d.person_name, d.employee_id || '',
        d.target_value ?? '', d.actual_value ?? '', d.data_source
      ]);
      
      const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `database_all_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出失败:', error);
    }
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

  // 筛选处理
  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  // 筛选下拉框组件
  const FilterSelect = ({ column, options, value }: { column: string; options: (string | number)[]; value: string }) => (
    <select
      className="w-full text-xs border border-slate-200 rounded px-1 py-0.5 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
      value={value}
      onChange={(e) => handleFilterChange(column, e.target.value)}
    >
      <option value="">全部</option>
      {options.map(opt => (
        <option key={String(opt)} value={String(opt)}>{opt}</option>
      ))}
    </select>
  );

  // 可排序表头
  const SortableHeader = ({ column, label }: { column: string; label: string }) => (
    <div 
      className="flex items-center gap-1 cursor-pointer hover:text-blue-600 text-xs text-slate-700"
      onClick={() => handleSort(column)}
    >
      {label}
      {sortBy === column && (
        <span className="text-blue-600">{sortOrder === 'asc' ? '↑' : '↓'}</span>
      )}
    </div>
  );

  // 密码验证界面
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-6">
        <div className="max-w-md mx-auto mt-20">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <Lock className="w-6 h-6 text-blue-600" />
              </div>
              <CardTitle>数据库访问验证</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">请输入访问密码</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="请输入密码"
                    autoFocus
                  />
                </div>
                {passwordError && (
                  <p className="text-sm text-red-600">{passwordError}</p>
                )}
                <Button type="submit" className="w-full">
                  验证密码
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
        <PageNavigation />
      </div>
    );
  }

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
          <Button variant="outline" size="sm" onClick={() => setShowChangePassword(true)}>
            <KeyRound className="h-4 w-4 mr-1" />
            修改密码
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearAllFilters} className="text-red-600">
              <X className="h-4 w-4 mr-1" />
              清除筛选
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="h-4 w-4 mr-1" />
            刷新
          </Button>
          <div className="relative">
            <Button variant="outline" size="sm" onClick={() => setShowExportMenu(!showExportMenu)}>
              <Download className="h-4 w-4 mr-1" />
              导出数据
              <ChevronDown className="h-4 w-4 ml-1" />
            </Button>
            {showExportMenu && (
              <div className="absolute right-0 mt-1 w-32 bg-white border border-slate-200 rounded-md shadow-lg z-10">
                <button
                  className="w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
                  onClick={() => {
                    exportCurrentPage();
                    setShowExportMenu(false);
                  }}
                >
                  导出当前页
                </button>
                <button
                  className="w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
                  onClick={() => {
                    exportAllData();
                    setShowExportMenu(false);
                  }}
                >
                  导出所有页
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 数据表格 */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-700">#</th>
                  <th className="px-2 py-1">
                    <SortableHeader column="year" label="绩效年度" />
                    <FilterSelect column="year" options={filterOptions.years} value={filters.year} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="quarter" label="季度" />
                    <FilterSelect column="quarter" options={filterOptions.quarters} value={filters.quarter} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="metric_name" label="KPI名称" />
                    <FilterSelect column="metric_name" options={filterOptions.metric_names} value={filters.metric_name} />
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-700">单位</th>
                  <th className="px-2 py-1">
                    <SortableHeader column="china_zone" label="南北中国区" />
                    <FilterSelect column="china_zone" options={filterOptions.china_zones} value={filters.china_zone} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="region" label="区域" />
                    <FilterSelect column="region" options={filterOptions.regions} value={filters.region} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="position_type" label="职位类型" />
                    <FilterSelect column="position_type" options={filterOptions.position_types} value={filters.position_type} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="person_name" label="姓名" />
                    <FilterSelect column="person_name" options={filterOptions.person_names} value={filters.person_name} />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="employee_id" label="工号" />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="target_value" label="季度目标" />
                  </th>
                  <th className="px-2 py-1">
                    <SortableHeader column="actual_value" label="季度业绩" />
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-700">达成率</th>
                  <th className="px-2 py-2 text-left text-xs font-medium text-slate-700">操作</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
                      加载中...
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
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
                        <td className="px-2 py-2 text-xs text-slate-900">{row.quarter}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.metric_name}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.unit}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.china_zone || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900">{row.region || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.position_type || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-900 font-medium">{row.person_name || '-'}</td>
                        <td className="px-2 py-2 text-xs text-slate-500">{row.employee_id || '-'}</td>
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
                        <td className="px-2 py-2 text-xs">
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                              onClick={() => handleEdit(row)}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-red-600 hover:text-red-800 hover:bg-red-50"
                              onClick={() => handleDelete(row)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 分页 */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>每页</span>
              <select
                className="border border-slate-200 rounded px-2 py-1"
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
              <span>条</span>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-slate-600">
                第 {page} / {totalPages || 1} 页
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <PageNavigation />
      <ChangePasswordDialog
        currentPassword={currentPassword}
        onChangePassword={handleChangePassword}
        open={showChangePassword}
        onOpenChange={setShowChangePassword}
      />
      
      {/* 编辑对话框 */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>编辑记录</DialogTitle>
          </DialogHeader>
          {editingRecord && (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>绩效年度</Label>
                <Input value={editingRecord.year} onChange={(e) => setEditingRecord({...editingRecord, year: Number(e.target.value)})} type="number" />
              </div>
              <div className="space-y-2">
                <Label>季度</Label>
                <Select value={editingRecord.quarter} onValueChange={(v) => setEditingRecord({...editingRecord, quarter: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Q1">Q1</SelectItem>
                    <SelectItem value="Q2">Q2</SelectItem>
                    <SelectItem value="Q3">Q3</SelectItem>
                    <SelectItem value="Q4">Q4</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>KPI名称</Label>
                <Select value={editingRecord.metric_name || ''} onValueChange={(v) => setEditingRecord({...editingRecord, metric_name: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="医院植入量-PFO">医院植入量-PFO</SelectItem>
                    <SelectItem value="渠道销售">渠道销售</SelectItem>
                    <SelectItem value="新医院开发-PFO">新医院开发-PFO</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>职位类别</Label>
                <Input value={editingRecord.position_type || ''} onChange={(e) => setEditingRecord({...editingRecord, position_type: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>区域</Label>
                <Input value={editingRecord.region || ''} onChange={(e) => setEditingRecord({...editingRecord, region: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>南北中国区</Label>
                <Input value={editingRecord.china_zone || ''} onChange={(e) => setEditingRecord({...editingRecord, china_zone: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>姓名</Label>
                <Input value={editingRecord.person_name || ''} onChange={(e) => setEditingRecord({...editingRecord, person_name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>单位</Label>
                <Input value={editingRecord.unit || ''} onChange={(e) => setEditingRecord({...editingRecord, unit: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>季度目标</Label>
                <Input value={editingRecord.target_value || ''} onChange={(e) => setEditingRecord({...editingRecord, target_value: Number(e.target.value)})} type="number" />
              </div>
              <div className="space-y-2">
                <Label>季度业绩</Label>
                <Input value={editingRecord.actual_value || ''} onChange={(e) => setEditingRecord({...editingRecord, actual_value: Number(e.target.value)})} type="number" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>取消</Button>
            <Button onClick={handleSaveEdit}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* 删除确认对话框 */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-sm text-slate-600">确定要删除这条记录吗？此操作不可撤销。</p>
            <div className="space-y-2">
              <Label>请输入数据库访问密码确认</Label>
              <Input 
                type="password" 
                value={deletePassword} 
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="请输入密码"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowDeleteDialog(false); setDeletePassword(''); }}>取消</Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>确认删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
