/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Trash2, Eye, Lock, Key, Undo2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { PageNavigation } from '@/components/ui/page-navigation';
import { ChangePasswordDialog } from '@/components/ui/change-password-dialog';
import { DataMatchingPage } from '@/components/pages/data-matching-page';
import type { Quarter } from '@/types/sales';

interface ParsedRecord {
  year: number;
  quarter: Quarter;
  metric_type: string;
  metric_name: string;
  unit: string;
  china_zone: string;
  china_zone_leader: string;
  region: string;
  position_type: string;
  person_name: string;
  employee_id?: string; // 工号
  dimension_type: string;
  dimension_name: string;
  target_value: number;
  actual_value: number | null;
}

interface UpdateDetail {
  index: string;
  oldValue: ParsedRecord;
  newValue: ParsedRecord;
}

interface UploadResult {
  success: boolean;
  message: string;
  details?: {
    inserted: number;
    updated: number;
    skipped: number;
  };
  updateDetails?: UpdateDetail[];
}

export default function DataUploadPage() {
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [parsedRecords, setParsedRecords] = useState<ParsedRecord[]>([]);
  const [rawExcelData, setRawExcelData] = useState<Record<string, unknown>[]>([]); // 原始Excel数据
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  
  // 操作模式: insert | update | upsert
  const [operationMode, setOperationMode] = useState<'insert' | 'update' | 'upsert'>('upsert');
  
  // 修改密码对话框
  const [showChangePassword, setShowChangePassword] = useState(false);
  
  // 是否进入匹配流程
  const [showMatching, setShowMatching] = useState(false);

  // 撤销功能：保存最近一次修改的信息
  const [lastOperation, setLastOperation] = useState<{
    type: 'update' | 'insert' | 'upsert';
    timestamp: number;
    updatedRecords?: { id: number; originalData: Record<string, unknown> }[];
    insertedIds?: number[];
  } | null>(null);
  const [undoing, setUndoing] = useState(false);

  // 密码从环境变量读取，不保存到 localStorage
  const DEFAULT_PASSWORD = process.env.NEXT_PUBLIC_DB_VISIT_PW || '';
  const [currentPassword, setCurrentPassword] = useState(DEFAULT_PASSWORD);

  // 验证密码（通过 API 验证，密码不暴露在前端）
  const handlePasswordSubmit = async () => {
    try {
      const res = await fetch('/api/auth/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, type: 'visit' }),
      });
      const result = await res.json();
      if (result.success && result.valid) {
        setIsAuthenticated(true);
        setPasswordError('');
        setCurrentPassword(password); // 保存当前会话密码用于修改密码功能
      } else {
        setPasswordError('密码错误，请重新输入');
      }
    } catch (error) {
      setPasswordError('验证失败，请重试');
    }
  };
  
  // 修改密码（仅当前会话有效，不保存）
  const handleChangePassword = (oldPassword: string, newPassword: string) => {
    if (oldPassword !== currentPassword) {
      return false;
    }
    setCurrentPassword(newPassword);
    return true;
  };

  // KPI名称映射到 metric_type
  const metricTypeMap: Record<string, string> = {
    '医院植入量-PFO': 'hospital_implant',
    '新医院开发-PFO': 'new_hospital',
    '渠道销售': 'channel_sales',
  };

  // 根据职位类别判断维度类型
  const getDimensionType = (positionType: string): string => {
    if (positionType.includes('南北中国区') || positionType.includes('中国区负责人')) {
      return 'china_zone';
    } else if (positionType === '大区经理') {
      return 'region';
    } else if (positionType === '省区经理') {
      return 'province';
    } else {
      return 'person';
    }
  };

  // 获取维度名称
  const getDimensionName = (positionType: string, region: string, personName: string, chinaZone: string): string => {
    if (positionType.includes('南北中国区') || positionType.includes('中国区负责人')) {
      return chinaZone;
    } else if (positionType === '大区经理') {
      return region;
    } else {
      return personName;
    }
  };

  // 解析上传的 Excel 文件（不做字段匹配，直接读取所有行）
  const parseFile = useCallback(async (file: File) => {
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as Record<string, unknown>[];

      // 直接保存原始数据，不做字段匹配和验证
      setParsedRecords([]); // 不需要转换后的记录
      setRawExcelData(jsonData); // 保存原始Excel数据
      setUploadResult({ 
        success: true, 
        message: `文件解析成功，共 ${jsonData.length} 条数据` 
      });
    } catch (error) {
      console.error('解析错误:', error);
      setUploadResult({ success: false, message: '文件解析失败，请检查文件格式' });
      setParsedRecords([]);
      setRawExcelData([]);
    }
  }, []);

  // 处理文件上传
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadResult(null);
      parseFile(selectedFile);
    }
  };

  // 提交数据到后端
  const handleSubmit = async () => {
    if (rawExcelData.length === 0) {
      setUploadResult({ success: false, message: '没有数据可上传' });
      return;
    }

    // 如果是 update 或 upsert 模式，进入匹配流程
    if (operationMode === 'update' || operationMode === 'upsert') {
      setShowMatching(true);
      return;
    }

    // insert 模式直接提交
    setUploading(true);
    try {
      const response = await fetch('/api/sales/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          records: parsedRecords,
          mode: operationMode 
        }),
      });

      const result = await response.json();
      
      if (response.ok) {
        setUploadResult({ 
          success: true, 
          message: `数据维护成功`,
          details: {
            inserted: result.inserted || 0,
            updated: result.updated || 0,
            skipped: result.skipped || 0,
          },
          updateDetails: result.updateDetails || [],
        });
      } else {
        setUploadResult({ success: false, message: result.error || '上传失败' });
      }
    } catch (error) {
      setUploadResult({ success: false, message: '网络错误，请重试' });
    } finally {
      setUploading(false);
    }
  };
  
  // 匹配流程完成后的回调
  const handleMatchingComplete = (result: { success: boolean; message?: string; operationRecord?: typeof lastOperation; insertedCount?: number; updatedCount?: number }) => {
    setShowMatching(false);
    if (result.success) {
      setUploadResult({ 
        success: true, 
        message: `数据处理成功`,
        details: {
          inserted: result.insertedCount || 0,
          updated: result.updatedCount || 0,
          skipped: 0,
        },
      });
      
      // 保存操作记录用于撤销
      if (result.operationRecord) {
        setLastOperation(result.operationRecord);
      }
      
      // 清空数据
      setFile(null);
      setParsedRecords([]);
      setRawExcelData([]);
    } else {
      setUploadResult({ success: false, message: result.message || '处理失败' });
    }
  };

  // 清空数据
  const handleClear = () => {
    setFile(null);
    setParsedRecords([]);
    setRawExcelData([]);
    setUploadResult(null);
  };

  // 撤销上次更改
  const handleUndo = async () => {
    if (!lastOperation || undoing) return;
    
    setUndoing(true);
    try {
      if (lastOperation.type === 'insert' && lastOperation.insertedIds?.length) {
        // 撤销插入：删除插入的记录
        const response = await fetch('/api/database/batch-delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: lastOperation.insertedIds }),
        });
        const result = await response.json();
        if (result.success) {
          setUploadResult({ success: true, message: `撤销成功：已删除 ${result.deletedCount || lastOperation.insertedIds.length} 条记录` });
          setLastOperation(null);
        } else {
          setUploadResult({ success: false, message: `撤销失败：${result.error || '未知错误'}` });
        }
      } else if (lastOperation.type === 'update' && lastOperation.updatedRecords?.length) {
        // 撤销更新：恢复原始值
        const updates = lastOperation.updatedRecords.map(r => ({
          id: r.id,
          ...r.originalData
        }));
        const response = await fetch('/api/database/batch-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates, isUndo: true }),
        });
        const result = await response.json();
        if (result.success) {
          setUploadResult({ success: true, message: `撤销成功：已恢复 ${result.successCount || lastOperation.updatedRecords.length} 条记录` });
          setLastOperation(null);
        } else {
          setUploadResult({ success: false, message: `撤销失败：${result.error || '未知错误'}` });
        }
      } else if (lastOperation.type === 'upsert') {
        // 撤销 upsert：同时撤销插入和更新
        let message = '';
        if (lastOperation.insertedIds?.length) {
          const delResponse = await fetch('/api/database/batch-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: lastOperation.insertedIds }),
          });
          const delResult = await delResponse.json();
          if (delResult.success) {
            message += `已删除 ${delResult.deletedCount || lastOperation.insertedIds.length} 条插入记录`;
          }
        }
        if (lastOperation.updatedRecords?.length) {
          const updates = lastOperation.updatedRecords.map(r => ({
            id: r.id,
            ...r.originalData
          }));
          const updResponse = await fetch('/api/database/batch-update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updates, isUndo: true }),
          });
          const updResult = await updResponse.json();
          if (updResult.success) {
            message += (message ? '，' : '') + `已恢复 ${updResult.successCount || lastOperation.updatedRecords.length} 条更新记录`;
          }
        }
        setUploadResult({ success: true, message: `撤销成功：${message || '无操作'}` });
        setLastOperation(null);
      }
    } catch (error) {
      console.error('撤销失败:', error);
      setUploadResult({ success: false, message: '撤销失败：网络错误' });
    } finally {
      setUndoing(false);
    }
  };

  // 获取指标显示名称
  const getMetricLabel = (metricType: string): string => {
    const labels: Record<string, string> = {
      'hospital_implant': '医院植入量',
      'new_hospital': '新医院开发',
      'channel_sales': '渠道销售',
    };
    return labels[metricType] || metricType;
  };

  // 获取季度显示名称
  const getQuarterLabel = (quarter: Quarter): string => {
    return quarter;
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* 数据匹配页面 */}
      {showMatching && (
        <DataMatchingPage
          uploadData={rawExcelData}
          mode={operationMode as 'update' | 'upsert'}
          onBack={() => setShowMatching(false)}
          onComplete={handleMatchingComplete}
        />
      )}
      
      {/* 正常上传界面 */}
      {!showMatching && !isAuthenticated && (
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              数据维护需要密码验证
            </CardTitle>
            <CardDescription>
              请输入密码以访问数据维护功能
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="password">密码</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="请输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePasswordSubmit()}
                  autoComplete="new-password"
                />
                {passwordError && (
                  <p className="text-sm text-red-500">{passwordError}</p>
                )}
              </div>
              <Button onClick={handlePasswordSubmit} className="w-full">
                验证密码
              </Button>
              <ChangePasswordDialog
                currentPassword={currentPassword}
                onChangePassword={handleChangePassword}
                trigger={
                  <Button variant="link" className="w-full text-muted-foreground">
                    修改密码
                  </Button>
                }
              />
            </div>
          </CardContent>
        </Card>
      )}

      {!showMatching && isAuthenticated && (
        <>
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold">数据维护</h1>
            <div className="flex gap-2">
              {lastOperation && (
                <Button variant="outline" onClick={handleUndo} disabled={undoing}>
                  <Undo2 className="mr-2 h-4 w-4" />
                  {undoing ? '撤销中...' : '撤销上次更改'}
                </Button>
              )}
              <ChangePasswordDialog
                currentPassword={currentPassword}
                onChangePassword={handleChangePassword}
                trigger={
                  <Button variant="outline">
                    <Key className="mr-2 h-4 w-4" />
                    修改密码
                  </Button>
                }
              />
              {rawExcelData.length > 0 && (
                <>
                  <Button variant="outline" onClick={() => setPreviewOpen(!previewOpen)}>
                    <Eye className="mr-2 h-4 w-4" />
                    {previewOpen ? '隐藏预览' : '预览数据'}
                  </Button>
                  <Button variant="outline" onClick={handleClear}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    清空
                  </Button>
                </>
              )}
            </div>
          </div>

          <Card>
        <CardHeader>
          <CardTitle>上传 Excel 文件</CardTitle>
          <CardDescription>
            支持 .xlsx 和 .xls 格式。文件应包含以下列：绩效年度、南北中国区、南北中国区负责人、大区、职位类别、姓名、KPI名称、单位、季度、季度目标、季度业绩
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <Input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 bg-muted rounded-full">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <span className="text-sm text-muted-foreground">
                    点击选择文件或拖拽文件到此处
                  </span>
                  {file && (
                    <Badge variant="secondary" className="mt-2">
                      <FileSpreadsheet className="mr-1 h-3 w-3" />
                      {file.name}
                    </Badge>
                  )}
                </div>
              </label>
            </div>

            {/* 操作模式选择 */}
            {rawExcelData.length > 0 && (
              <div className="border rounded-lg p-4 space-y-4">
                <div className="font-medium text-base">数据库操作模式</div>
                <div className="grid grid-cols-3 gap-4">
                  {/* Insert 按钮 */}
                  <label className={`relative group cursor-pointer transition-all duration-200 ${
                    operationMode === 'insert' 
                      ? 'ring-2 ring-blue-500 ring-offset-2' 
                      : 'hover:shadow-lg'
                  }`}>
                    <input
                      type="radio"
                      name="operationMode"
                      value="insert"
                      checked={operationMode === 'insert'}
                      onChange={() => setOperationMode('insert')}
                      className="sr-only"
                    />
                    <div className={`px-4 py-3 rounded-xl border-2 transition-all duration-200 ${
                      operationMode === 'insert'
                        ? 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-400 shadow-md'
                        : 'bg-white border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'
                    }`}>
                      <div className="flex items-center gap-3">
                        {/* 单选按钮圆点 */}
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          operationMode === 'insert'
                            ? 'border-blue-500 bg-blue-500'
                            : 'border-gray-300 group-hover:border-blue-400'
                        }`}>
                          {operationMode === 'insert' && (
                            <div className="w-2 h-2 rounded-full bg-white" />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <div className={`font-semibold text-sm transition-colors ${
                            operationMode === 'insert' ? 'text-blue-700' : 'text-gray-700'
                          }`}>
                            Insert
                          </div>
                          <div className={`text-xs transition-colors ${
                            operationMode === 'insert' ? 'text-blue-500' : 'text-gray-500'
                          }`}>
                            插入
                          </div>
                        </div>
                      </div>
                    </div>
                  </label>
                  
                  {/* Update 按钮 */}
                  <label className={`relative group cursor-pointer transition-all duration-200 ${
                    operationMode === 'update' 
                      ? 'ring-2 ring-orange-500 ring-offset-2' 
                      : 'hover:shadow-lg'
                  }`}>
                    <input
                      type="radio"
                      name="operationMode"
                      value="update"
                      checked={operationMode === 'update'}
                      onChange={() => setOperationMode('update')}
                      className="sr-only"
                    />
                    <div className={`px-4 py-3 rounded-xl border-2 transition-all duration-200 ${
                      operationMode === 'update'
                        ? 'bg-gradient-to-br from-orange-50 to-orange-100 border-orange-400 shadow-md'
                        : 'bg-white border-gray-200 hover:border-orange-300 hover:bg-orange-50/50'
                    }`}>
                      <div className="flex items-center gap-3">
                        {/* 单选按钮圆点 */}
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          operationMode === 'update'
                            ? 'border-orange-500 bg-orange-500'
                            : 'border-gray-300 group-hover:border-orange-400'
                        }`}>
                          {operationMode === 'update' && (
                            <div className="w-2 h-2 rounded-full bg-white" />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <div className={`font-semibold text-sm transition-colors ${
                            operationMode === 'update' ? 'text-orange-700' : 'text-gray-700'
                          }`}>
                            Update
                          </div>
                          <div className={`text-xs transition-colors ${
                            operationMode === 'update' ? 'text-orange-500' : 'text-gray-500'
                          }`}>
                            更新
                          </div>
                        </div>
                      </div>
                    </div>
                  </label>
                  
                  {/* Upsert 按钮 */}
                  <label className={`relative group cursor-pointer transition-all duration-200 ${
                    operationMode === 'upsert' 
                      ? 'ring-2 ring-green-500 ring-offset-2' 
                      : 'hover:shadow-lg'
                  }`}>
                    <input
                      type="radio"
                      name="operationMode"
                      value="upsert"
                      checked={operationMode === 'upsert'}
                      onChange={() => setOperationMode('upsert')}
                      className="sr-only"
                    />
                    <div className={`px-4 py-3 rounded-xl border-2 transition-all duration-200 ${
                      operationMode === 'upsert'
                        ? 'bg-gradient-to-br from-green-50 to-green-100 border-green-400 shadow-md'
                        : 'bg-white border-gray-200 hover:border-green-300 hover:bg-green-50/50'
                    }`}>
                      <div className="flex items-center gap-3">
                        {/* 单选按钮圆点 */}
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          operationMode === 'upsert'
                            ? 'border-green-500 bg-green-500'
                            : 'border-gray-300 group-hover:border-green-400'
                        }`}>
                          {operationMode === 'upsert' && (
                            <div className="w-2 h-2 rounded-full bg-white" />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <div className={`font-semibold text-sm transition-colors ${
                            operationMode === 'upsert' ? 'text-green-700' : 'text-gray-700'
                          }`}>
                            Upsert
                          </div>
                          <div className={`text-xs transition-colors ${
                            operationMode === 'upsert' ? 'text-green-500' : 'text-gray-500'
                          }`}>
                            更新或插入
                          </div>
                        </div>
                      </div>
                    </div>
                  </label>
                </div>
                
                {/* 功能说明 */}
                <div className="bg-muted/50 rounded-lg p-4 text-sm">
                  <div className="font-medium text-base mb-3">功能说明</div>
                  <div className="grid gap-3">
                    <div className={`p-3 rounded-lg transition-all ${
                      operationMode === 'insert' 
                        ? 'bg-blue-50 border-2 border-blue-200' 
                        : 'bg-white/50'
                    }`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-bold">I</span>
                        <span className="font-semibold text-blue-700">Insert（插入）</span>
                      </div>
                      <p className="text-gray-600 leading-relaxed">将上传表格中的所有记录直接添加到数据库中，不需要索引字段匹配。</p>
                    </div>
                    <div className={`p-3 rounded-lg transition-all ${
                      operationMode === 'update' 
                        ? 'bg-orange-50 border-2 border-orange-200' 
                        : 'bg-white/50'
                    }`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold">U</span>
                        <span className="font-semibold text-orange-700">Update（更新）</span>
                      </div>
                      <p className="text-gray-600 leading-relaxed">点击确认后，先设置索引字段和更新字段。通过索引字段在数据库中匹配记录，匹配到的记录用更新字段的值进行修改，匹配不到的记录跳过。</p>
                    </div>
                    <div className={`p-3 rounded-lg transition-all ${
                      operationMode === 'upsert' 
                        ? 'bg-green-50 border-2 border-green-200' 
                        : 'bg-white/50'
                    }`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center text-xs font-bold">U+</span>
                        <span className="font-semibold text-green-700">Upsert（更新或插入）</span>
                      </div>
                      <p className="text-gray-600 leading-relaxed">点击确认后，先设置索引字段和更新字段。通过索引字段在数据库中匹配记录，匹配到的记录用更新字段的值进行修改，匹配不到的记录插入数据库。</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t text-xs text-gray-500">
                    <span className="font-medium">说明：</span> Update和Upsert模式的索引字段和更新字段由用户在后续步骤中选择设置。
                  </div>
                </div>
              </div>
            )}

            {uploadResult && (
              <Alert variant={uploadResult.success ? 'default' : 'destructive'}>
                {uploadResult.success ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <AlertDescription>
                  {uploadResult.message}
                  {uploadResult.details && (
                    <span className="block mt-1 text-sm">
                      新增: {uploadResult.details.inserted} 条，更新: {uploadResult.details.updated} 条，跳过: {uploadResult.details.skipped} 条
                    </span>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {/* 更新详情展示 */}
            {uploadResult?.success && uploadResult.updateDetails && uploadResult.updateDetails.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">更新详情（共 {uploadResult.updateDetails.length} 条）</CardTitle>
                  <CardDescription>以下记录已更新，展示了原来的值和更新后的值</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {uploadResult.updateDetails.map((detail, index) => (
                      <div key={index} className="border rounded-lg p-3 bg-gray-50">
                        <div className="font-medium text-sm text-gray-700 mb-2">{detail.index}</div>
                        <div className="grid grid-cols-2 gap-4 text-xs">
                          <div className="bg-red-50 rounded p-2 border border-red-200">
                            <div className="font-semibold text-red-700 mb-1">原值</div>
                            <div className="space-y-1">
                              <div><span className="text-gray-500">目标:</span> <span className="font-mono">{detail.oldValue.target_value}</span></div>
                              <div><span className="text-gray-500">业绩:</span> <span className="font-mono">{detail.oldValue.actual_value ?? '-'}</span></div>
                              <div><span className="text-gray-500">单位:</span> <span className="font-mono">{detail.oldValue.unit}</span></div>
                              <div><span className="text-gray-500">南北中国区:</span> <span className="font-mono">{detail.oldValue.china_zone}</span></div>
                              <div><span className="text-gray-500">区域:</span> <span className="font-mono">{detail.oldValue.region}</span></div>
                            </div>
                          </div>
                          <div className="bg-green-50 rounded p-2 border border-green-200">
                            <div className="font-semibold text-green-700 mb-1">新值</div>
                            <div className="space-y-1">
                              <div><span className="text-gray-500">目标:</span> <span className="font-mono">{detail.newValue.target_value}</span></div>
                              <div><span className="text-gray-500">业绩:</span> <span className="font-mono">{detail.newValue.actual_value ?? '-'}</span></div>
                              <div><span className="text-gray-500">单位:</span> <span className="font-mono">{detail.newValue.unit}</span></div>
                              <div><span className="text-gray-500">南北中国区:</span> <span className="font-mono">{detail.newValue.china_zone}</span></div>
                              <div><span className="text-gray-500">区域:</span> <span className="font-mono">{detail.newValue.region}</span></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {rawExcelData.length > 0 && (
              <div className="flex justify-end">
                <Button onClick={handleSubmit} disabled={uploading}>
                  {uploading ? '上传中...' : '确认上传'}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {previewOpen && rawExcelData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>数据预览（前 50 条）</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(rawExcelData[0] || {}).map((key) => (
                      <TableHead key={key}>{key}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rawExcelData.slice(0, 50).map((record, index) => (
                    <TableRow key={index}>
                      {Object.values(record).map((value, i) => (
                        <TableCell key={i}>{String(value ?? '-')}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {rawExcelData.length > 50 && (
                <p className="text-center text-sm text-muted-foreground mt-4">
                  还有 {rawExcelData.length - 50} 条数据未显示
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
        </>
      )}
      {!showMatching && <PageNavigation />}
    </div>
  );
}
