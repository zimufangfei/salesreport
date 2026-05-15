/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  X,
  Plus,
  Info,
  Database,
  FileSpreadsheet,
  RefreshCw
} from 'lucide-react';

// 数据库字段定义
const DATABASE_FIELDS = [
  { key: 'year', label: '绩效年度', type: 'number' },
  { key: 'quarter', label: '季度', type: 'number' },
  { key: 'metric_name', label: 'KPI名称', type: 'string' },
  { key: 'person_name', label: '姓名', type: 'string' },
  { key: 'employee_id', label: '工号', type: 'string' },
  { key: 'region', label: '区域', type: 'string' },
  { key: 'position_type', label: '职位类别', type: 'string' },
  { key: 'china_zone', label: '南北中国区', type: 'string' },
  { key: 'target_value', label: '季度目标', type: 'number' },
  { key: 'actual_value', label: '季度业绩', type: 'number' },
  { key: 'metric_type', label: '指标类型', type: 'string' },
  { key: 'unit', label: '单位', type: 'string' },
];

// 上传表格列名到数据库字段的映射（用于自动匹配）
const UPLOAD_COLUMN_MAPPING: Record<string, string> = {
  '绩效年度': 'year',
  '年度': 'year',
  '季度': 'quarter',
  'KPI名称': 'metric_name',
  '指标名称': 'metric_name',
  '姓名': 'person_name',
  '人员姓名': 'person_name',
  '工号': 'employee_id',
  '员工编号': 'employee_id',
  '大区': 'region',
  '区域': 'region',
  '职位类别': 'position_type',
  '职位类型': 'position_type',
  '南北中国区': 'china_zone',
  '中国区': 'china_zone',
  '季度目标': 'target_value',
  '目标': 'target_value',
  '季度业绩': 'actual_value',
  '业绩': 'actual_value',
  '单位': 'unit',
  '指标类型': 'metric_type',
};

// 默认索引字段（数据库字段key）
const DEFAULT_INDEX_FIELDS = ['year', 'quarter', 'metric_name', 'person_name'];

interface UploadRecord {
  [key: string]: unknown;
}

interface DatabaseRecord {
  id: number;
  [key: string]: unknown;
}

interface OperationResult {
  success: boolean;
  message?: string;
  data?: unknown;
  originalRecords?: DatabaseRecord[];
  insertedIds?: number[];
  insertRecords?: UploadRecord[];
  updatedCount?: number;
  insertedCount?: number;
  error?: string;
  operationRecord?: OperationRecord;
}

interface OperationRecord {
  type: 'update' | 'upsert' | 'insert';
  timestamp: number;
  originalRecords?: DatabaseRecord[];
  insertedIds?: number[];
  updatedRecords?: { id: number; originalData: Record<string, unknown> }[];
}

interface DataMatchingPageProps {
  uploadData: UploadRecord[];
  mode: 'update' | 'upsert';
  onBack: () => void;
  onComplete: (result: OperationResult) => void;
}

// 字段映射对
interface FieldMapping {
  uploadField: string;      // 上传字段名
  dbField: string;          // 数据库字段名
  isManualInput: boolean;   // 是否手动输入
  manualValue: string;      // 手动输入的值
}

export function DataMatchingPage({ uploadData, mode, onBack, onComplete }: DataMatchingPageProps) {
  const [step, setStep] = useState(1); // 1: 索引字段设置, 2: 更新字段设置, 3: 预览确认
  
  // 索引字段映射列表（左：上传字段，右：数据库字段）
  const [indexMappings, setIndexMappings] = useState<FieldMapping[]>([]);
  
  // 更新字段映射列表
  const [updateMappings, setUpdateMappings] = useState<FieldMapping[]>([]);
  
  // 数据库数据
  const [databaseRecords, setDatabaseRecords] = useState<DatabaseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // 匹配结果
  const [matchResults, setMatchResults] = useState<{
    matched: { upload: UploadRecord; database: DatabaseRecord[] }[];
    unmatched: UploadRecord[];
  }>({ matched: [], unmatched: [] });

  // 获取上传文件的字段名
  const uploadFields = useMemo(() => {
    if (uploadData.length === 0) return [];
    return Object.keys(uploadData[0]);
  }, [uploadData]);

  // 初始化索引字段映射
  useEffect(() => {
    const mappings: FieldMapping[] = DEFAULT_INDEX_FIELDS.map(dbField => {
      // 先通过映射表找到对应的上传字段
      const mappedUploadField = Object.entries(UPLOAD_COLUMN_MAPPING)
        .find(([_, db]) => db === dbField)?.[0] || '';
      
      // 检查上传数据中是否存在该字段
      const uploadField = uploadFields.includes(mappedUploadField) 
        ? mappedUploadField 
        : uploadFields.find(f => 
            f.toLowerCase() === dbField.toLowerCase() ||
            f.toLowerCase().includes(dbField.toLowerCase()) ||
            dbField.toLowerCase().includes(f.toLowerCase())
          ) || '';
      
      return { uploadField, dbField, isManualInput: false, manualValue: '' };
    });
    
    setIndexMappings(mappings);
  }, [uploadFields]);

  // 初始化更新字段映射（除索引字段外的其他字段）
  useEffect(() => {
    // 只有当索引字段已经初始化完成后才执行
    if (indexMappings.length === 0) return;
    
    const indexDbFields = indexMappings.map(m => m.dbField).filter(Boolean);
    const otherDbFields = DATABASE_FIELDS.filter(f => !indexDbFields.includes(f.key));
    
    const mappings: FieldMapping[] = otherDbFields.map(field => {
      // 先通过映射表找到对应的上传字段
      const mappedUploadField = Object.entries(UPLOAD_COLUMN_MAPPING)
        .find(([_, db]) => db === field.key)?.[0] || '';
      
      // 检查上传数据中是否存在该字段
      const uploadField = uploadFields.includes(mappedUploadField)
        ? mappedUploadField
        : uploadFields.find(f => 
            f.toLowerCase() === field.key.toLowerCase() ||
            f.toLowerCase().includes(field.key.toLowerCase()) ||
            field.key.toLowerCase().includes(f.toLowerCase())
          ) || '';
      return { uploadField, dbField: field.key, isManualInput: false, manualValue: '' };
    });
    
    setUpdateMappings(mappings);
  }, [indexMappings, uploadFields]);

  // 获取数据库数据
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/database?pageSize=10000');
        const result = await response.json();
        if (result.success) {
          setDatabaseRecords(result.data);
        }
      } catch (error) {
        console.error('获取数据库数据失败:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // 添加索引字段映射
  const addIndexMapping = () => {
    setIndexMappings([...indexMappings, { uploadField: '', dbField: '', isManualInput: false, manualValue: '' }]);
  };

  // 更新索引字段映射
  const updateIndexMapping = (index: number, field: 'uploadField' | 'dbField', value: string) => {
    const newMappings = [...indexMappings];
    newMappings[index][field] = value;
    setIndexMappings(newMappings);
  };

  // 删除索引字段映射
  const removeIndexMapping = (index: number) => {
    setIndexMappings(indexMappings.filter((_, i) => i !== index));
  };

  // 添加更新字段映射
  const addUpdateMapping = () => {
    setUpdateMappings([...updateMappings, { uploadField: '', dbField: '', isManualInput: false, manualValue: '' }]);
  };

  // 更新字段映射
  const updateUpdateMapping = (index: number, field: 'uploadField' | 'dbField', value: string) => {
    const newMappings = [...updateMappings];
    newMappings[index][field] = value;
    setUpdateMappings(newMappings);
  };

  // 删除更新字段映射
  const removeUpdateMapping = (index: number) => {
    setUpdateMappings(updateMappings.filter((_, i) => i !== index));
  };

  // 执行匹配并跳转到步骤2
  const performMatchAndGoToStep2 = () => {
    const matched: { upload: UploadRecord; database: DatabaseRecord[] }[] = [];
    const unmatched: UploadRecord[] = [];

    uploadData.forEach((uploadRecord) => {
      // 构建匹配条件
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const conditions: Record<string, unknown> = {};
      let allConditionsMet = true;

      indexMappings.forEach(({ uploadField, dbField, isManualInput, manualValue }) => {
        if (dbField) {
          // 如果是手动输入模式，使用手动输入的值
          const value = isManualInput ? manualValue : (uploadField ? uploadRecord[uploadField] : undefined);
          if (value !== undefined && value !== null && value !== '') {
            conditions[dbField] = value;
          } else {
            allConditionsMet = false;
          }
        } else {
          allConditionsMet = false;
        }
      });

      if (!allConditionsMet || Object.keys(conditions).length === 0) {
        unmatched.push(uploadRecord);
        return;
      }

      // 在数据库中查找匹配记录
      const matchingRecords = databaseRecords.filter(dbRecord => {
        return Object.entries(conditions).every(([key, value]) => {
          const dbValue = dbRecord[key];
          
          // 处理数值类型比较
          if (typeof value === 'number' || typeof dbValue === 'number') {
            return Number(dbValue) === Number(value);
          }
          // 字符串比较（忽略前后空格）
          return String(dbValue).trim() === String(value).trim();
        });
      });

      if (matchingRecords.length > 0) {
        matched.push({ upload: uploadRecord, database: matchingRecords });
      } else {
        unmatched.push(uploadRecord);
      }
    });

    setMatchResults({ matched, unmatched });
    setStep(2);
  };

  // 执行匹配
  const performMatch = () => {
    const matched: { upload: UploadRecord; database: DatabaseRecord[] }[] = [];
    const unmatched: UploadRecord[] = [];

    uploadData.forEach(uploadRecord => {
      // 构建匹配条件
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const conditions: Record<string, unknown> = {};
      let allConditionsMet = true;

      indexMappings.forEach(({ uploadField, dbField, isManualInput, manualValue }) => {
        if (dbField) {
          const value = isManualInput ? manualValue : (uploadField ? uploadRecord[uploadField] : undefined);
          if (value !== undefined && value !== null && value !== '') {
            conditions[dbField] = value;
          } else {
            allConditionsMet = false;
          }
        } else {
          allConditionsMet = false;
        }
      });

      if (!allConditionsMet || Object.keys(conditions).length === 0) {
        unmatched.push(uploadRecord);
        return;
      }

      // 在数据库中查找匹配记录
      const matchingRecords = databaseRecords.filter(dbRecord => {
        return Object.entries(conditions).every(([key, value]) => {
          const dbValue = dbRecord[key];
          
          // 处理数值类型比较
          if (typeof value === 'number' || typeof dbValue === 'number') {
            return Number(dbValue) === Number(value);
          }
          // 字符串比较（忽略空格）
          return String(dbValue).trim() === String(value).trim();
        });
      });

      if (matchingRecords.length > 0) {
        matched.push({ upload: uploadRecord, database: matchingRecords });
      } else {
        unmatched.push(uploadRecord);
      }
    });

    setMatchResults({ matched, unmatched });
    setStep(3);
  };

  // 执行更新/插入操作
  const executeOperation = async () => {
    setIsLoading(true);
    try {
      const updates: Record<string, unknown>[] = [];
      const inserts: Record<string, unknown>[] = [];
      
      // 记录原始数据用于撤销
      const originalRecords: DatabaseRecord[] = [];
      const insertedIds: number[] = [];

      // 处理匹配到的记录：执行更新
      matchResults.matched.forEach(({ upload, database }) => {
        database.forEach(dbRecord => {
          const updateData: Record<string, unknown> = { id: dbRecord.id };
          updateMappings.forEach(({ uploadField, dbField, isManualInput, manualValue }) => {
            if (dbField) {
              // 如果是手动输入模式，使用手动输入的值；否则使用上传字段的值
              const value = isManualInput ? manualValue : (uploadField ? upload[uploadField] : undefined);
              if (value !== undefined && value !== null && value !== '') {
                updateData[dbField] = value;
              }
            }
          });
          if (Object.keys(updateData).length > 1) {
            // 保存原始记录用于撤销
            originalRecords.push({ ...dbRecord });
            updates.push(updateData);
          }
        });
      });

      // 对于 upsert 模式，未匹配的记录需要插入
      if (mode === 'upsert') {
        matchResults.unmatched.forEach(upload => {
          const insertData: Record<string, unknown> = {};
          // 使用索引字段和更新字段的值
          [...indexMappings, ...updateMappings].forEach(({ uploadField, dbField, isManualInput, manualValue }) => {
            if (dbField) {
              // 如果是手动输入模式，使用手动输入的值；否则使用上传字段的值
              const value = isManualInput ? manualValue : (uploadField ? upload[uploadField] : undefined);
              if (value !== undefined && value !== null && value !== '') {
                insertData[dbField] = value;
              }
            }
          });
          if (Object.keys(insertData).length > 0) {
            inserts.push(insertData);
          }
        });
      }

      // 执行更新
      if (updates.length > 0) {
        const response = await fetch('/api/database/batch-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates }),
        });
        const result = await response.json();
        if (!result.success) {
          throw new Error(result.error || '更新失败');
        }
      }

      // 执行插入
      if (inserts.length > 0) {
        const response = await fetch('/api/database/batch-insert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ records: inserts }),
        });
        const result = await response.json();
        if (!result.success) {
          throw new Error(result.error || '插入失败');
        }
        // 记录插入的记录ID
        if (result.data) {
          (result.data as { id?: number }[]).forEach((record) => {
            if (record.id) {
              insertedIds.push(record.id);
            }
          });
        }
      }

      // 构建操作记录用于撤销
      const operationRecord = {
        type: mode as 'update' | 'upsert',
        timestamp: Date.now(),
        originalRecords,
        insertedIds,
        updatedCount: updates.length,
        insertedCount: inserts.length,
      };

      onComplete({
        success: true,
        updatedCount: updates.length,
        insertedCount: inserts.length,
        operationRecord,
      });
    } catch (error: unknown) {
      onComplete({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 获取已使用的字段（用于排除）
  const usedIndexDbFields = indexMappings.map(m => m.dbField).filter(Boolean);
  const usedIndexUploadFields = indexMappings.map(m => m.uploadField).filter(Boolean);
  const usedUpdateDbFields = updateMappings.map(m => m.dbField).filter(Boolean);
  const usedUpdateUploadFields = updateMappings.map(m => m.uploadField).filter(Boolean);

  return (
    <div className="space-y-6">
      {/* 步骤指示器 */}
      <div className="flex items-center justify-center space-x-4">
        {[1, 2, 3].map(s => (
          <div key={s} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              step >= s ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              {s}
            </div>
            {s < 3 && <div className={`w-16 h-1 ${step > s ? 'bg-blue-600' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>
      <div className="flex justify-center space-x-8 text-sm">
        <span className={step === 1 ? 'text-blue-600 font-medium' : 'text-gray-500'}>索引字段设置</span>
        <span className={step === 2 ? 'text-blue-600 font-medium' : 'text-gray-500'}>更新字段设置</span>
        <span className={step === 3 ? 'text-blue-600 font-medium' : 'text-gray-500'}>预览确认</span>
      </div>

      {/* 步骤1: 索引字段设置 */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              步骤1: 索引字段设置
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                索引字段用于匹配上传数据与数据库记录。左边选择上传表格字段，右边选择数据库字段，系统将通过这些字段查找需要更新的记录。
              </AlertDescription>
            </Alert>

            {/* 调试信息：显示上传表格字段 */}
            {uploadFields.length > 0 && (
              <div className="p-3 bg-gray-50 rounded-lg text-sm">
                <div className="font-medium text-gray-700 mb-1">上传表格字段：</div>
                <div className="flex flex-wrap gap-2">
                  {uploadFields.map((f, i) => (
                    <span key={i} className="px-2 py-0.5 bg-white border rounded text-gray-600">{f}</span>
                  ))}
                </div>
              </div>
            )}

            {/* 双列字段映射 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">索引字段设置</Label>
                <Button variant="outline" size="sm" onClick={addIndexMapping}>
                  <Plus className="w-4 h-4 mr-1" />
                  添加字段
                </Button>
              </div>
              
              {/* 列标题 */}
              <div className="flex items-center gap-2 px-3 mb-2">
                <div className="w-32 text-sm font-medium text-gray-500">数据库字段</div>
                <div className="w-20"></div>
                <div className="w-20"></div>
                <div className="flex-1 text-sm font-medium text-gray-500">表格字段 / 手动输入</div>
                <div className="w-8"></div>
              </div>
              
              <div className="space-y-3">
                {indexMappings.map((mapping, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                    {/* 数据库字段选择 */}
                    <Select
                      value={mapping.dbField}
                      onValueChange={(value) => updateIndexMapping(idx, 'dbField', value)}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue placeholder="选择字段" />
                      </SelectTrigger>
                      <SelectContent>
                        {DATABASE_FIELDS.map(field => (
                          <SelectItem key={field.key} value={field.key}>
                            {field.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    {/* 固定文字 */}
                    <span className="text-gray-600 whitespace-nowrap text-sm">的值匹配</span>
                    
                    {/* 值来源类型选择：字段/值 */}
                    <Select
                      value={mapping.isManualInput ? 'value' : 'field'}
                      onValueChange={(value) => {
                        if (value === 'value') {
                          setIndexMappings(prev => prev.map((m, i) => 
                            i === idx ? { ...m, isManualInput: true, uploadField: '' } : m
                          ));
                        } else {
                          setIndexMappings(prev => prev.map((m, i) => 
                            i === idx ? { ...m, isManualInput: false, uploadField: '' } : m
                          ));
                        }
                      }}
                    >
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="field">字段</SelectItem>
                        <SelectItem value="value">值</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {/* 右侧：根据类型显示下拉框或输入框 */}
                    {mapping.isManualInput ? (
                      <Input
                        value={mapping.manualValue}
                        onChange={(e) => setIndexMappings(prev => prev.map((m, i) => 
                          i === idx ? { ...m, manualValue: e.target.value } : m
                        ))}
                        placeholder="输入固定值"
                        className="flex-1"
                      />
                    ) : (
                      <Select
                        value={mapping.uploadField}
                        onValueChange={(value) => updateIndexMapping(idx, 'uploadField', value)}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="选择表格字段" />
                        </SelectTrigger>
                        <SelectContent>
                          {uploadFields.map(field => (
                            <SelectItem key={field} value={field}>
                              {field}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    
                    {/* 删除按钮 */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeIndexMapping(idx)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
                
                {indexMappings.length === 0 && (
                  <div className="p-4 text-center text-gray-500 border rounded-lg">
                    暂无索引字段，请点击「添加字段」按钮添加
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={onBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                返回
              </Button>
              <Button 
                onClick={performMatchAndGoToStep2}
                disabled={indexMappings.length === 0 || indexMappings.some(m => !m.uploadField || !m.dbField) || isLoading}
              >
                {isLoading ? '匹配中...' : '下一步'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 步骤2: 更新字段设置 */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5" />
              步骤2: 更新字段设置
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 匹配结果统计 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border rounded-lg p-4 bg-green-50">
                <div className="flex items-center gap-2 text-green-600 mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-medium">匹配成功</span>
                </div>
                <div className="text-2xl font-bold text-green-700">
                  {matchResults.matched.reduce((sum, m) => sum + m.database.length, 0)} 条
                </div>
                <div className="text-sm text-green-600 mt-1">
                  上传记录 {matchResults.matched.length} 条 × 匹配到的数据库记录
                </div>
              </div>
              <div className="border rounded-lg p-4 bg-orange-50">
                <div className="flex items-center gap-2 text-orange-600 mb-2">
                  <AlertCircle className="w-5 h-5" />
                  <span className="font-medium">未匹配</span>
                </div>
                <div className="text-2xl font-bold text-orange-700">
                  {matchResults.unmatched.length} 条
                </div>
                <div className="text-sm text-orange-600 mt-1">
                  上传记录未找到匹配
                </div>
              </div>
            </div>

            {/* 匹配说明 */}
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-700">
                <strong>匹配逻辑说明：</strong>对于上传表格中的每一条记录，用索引字段的值在数据库中查找匹配记录。
                找到几条便匹配到几条。最终匹配到的记录条数 = 所有上传记录匹配到的数据库记录之和。
              </AlertDescription>
            </Alert>

            {/* 匹配记录预览 */}
            {matchResults.matched.length > 0 && (
              <div className="space-y-2">
                <Label className="text-base font-medium">匹配记录预览（前5条）</Label>
                <div className="border rounded-lg max-h-60 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {indexMappings.map((m, idx) => (
                          <TableHead key={idx}>{String(m.uploadField || '')}</TableHead>
                        ))}
                        <TableHead>匹配数量</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {matchResults.matched.slice(0, 5).map((item, idx) => (
                        <TableRow key={idx}>
                          {indexMappings.map((m, i) => (
                            <TableCell key={i}>{String(item.upload[m.uploadField] ?? '')}</TableCell>
                          ))}
                          <TableCell>{item.database.length}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                更新字段是指需要更新的字段。系统将用上传文件中的数据替换匹配到的数据库记录中的对应字段值。
              </AlertDescription>
            </Alert>

            {/* 双列字段映射 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">字段更新设置</Label>
                <Button variant="outline" size="sm" onClick={addUpdateMapping}>
                  <Plus className="w-4 h-4 mr-1" />
                  添加字段
                </Button>
              </div>
              
              {/* 列标题 */}
              <div className="flex items-center gap-2 px-3 mb-2">
                <div className="w-32 text-sm font-medium text-gray-500">数据库字段</div>
                <div className="w-20"></div>
                <div className="w-20"></div>
                <div className="flex-1 text-sm font-medium text-gray-500">表格字段 / 手动输入</div>
                <div className="w-8"></div>
              </div>
              
              <div className="space-y-3">
                {updateMappings.map((mapping, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                    {/* 数据库字段选择 */}
                    <Select
                      value={mapping.dbField}
                      onValueChange={(value) => updateUpdateMapping(idx, 'dbField', value)}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue placeholder="选择字段" />
                      </SelectTrigger>
                      <SelectContent>
                        {DATABASE_FIELDS.map(field => (
                          <SelectItem key={field.key} value={field.key}>
                            {field.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    {/* 固定文字 */}
                    <span className="text-gray-600 whitespace-nowrap text-sm">的值设为</span>
                    
                    {/* 值来源类型选择：字段/值 */}
                    <Select
                      value={mapping.isManualInput ? 'value' : 'field'}
                      onValueChange={(value) => {
                        if (value === 'value') {
                          setUpdateMappings(prev => prev.map((m, i) => 
                            i === idx ? { ...m, isManualInput: true, uploadField: '' } : m
                          ));
                        } else {
                          setUpdateMappings(prev => prev.map((m, i) => 
                            i === idx ? { ...m, isManualInput: false, uploadField: '' } : m
                          ));
                        }
                      }}
                    >
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="field">字段</SelectItem>
                        <SelectItem value="value">值</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {/* 右侧：根据类型显示下拉框或输入框 */}
                    {mapping.isManualInput ? (
                      <Input
                        value={mapping.manualValue}
                        onChange={(e) => setUpdateMappings(prev => prev.map((m, i) => 
                          i === idx ? { ...m, manualValue: e.target.value } : m
                        ))}
                        placeholder="输入固定值"
                        className="flex-1"
                      />
                    ) : (
                      <Select
                        value={mapping.uploadField}
                        onValueChange={(value) => updateUpdateMapping(idx, 'uploadField', value)}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="选择表格字段" />
                        </SelectTrigger>
                        <SelectContent>
                          {uploadFields.map(field => (
                            <SelectItem key={field} value={field}>
                              {field}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    
                    {/* 删除按钮 */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeUpdateMapping(idx)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
                
                {updateMappings.length === 0 && (
                  <div className="p-4 text-center text-gray-500 border rounded-lg">
                    暂无更新字段，请点击「添加字段」按钮添加
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                上一步
              </Button>
              <Button 
                onClick={() => setStep(3)}
                disabled={updateMappings.length === 0 || updateMappings.every(m => !m.uploadField)}
              >
                下一步
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 步骤3: 预览确认 */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              步骤3: 预览确认
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 操作汇总 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border rounded-lg p-4 bg-blue-50">
                <div className="flex items-center gap-2 text-blue-600 mb-2">
                  <RefreshCw className="w-5 h-5" />
                  <span className="font-medium">将要更新</span>
                </div>
                <div className="text-2xl font-bold text-blue-700">
                  {matchResults.matched.reduce((sum, m) => sum + m.database.length, 0)} 条记录
                </div>
                <div className="text-sm text-blue-600 mt-1">
                  来自 {matchResults.matched.length} 条上传数据
                </div>
              </div>
              {mode === 'upsert' && (
                <div className="border rounded-lg p-4 bg-green-50">
                  <div className="flex items-center gap-2 text-green-600 mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">将要新增</span>
                  </div>
                  <div className="text-2xl font-bold text-green-700">
                    {matchResults.unmatched.length} 条记录
                  </div>
                  <div className="text-sm text-green-600 mt-1">
                    未匹配的上传数据
                  </div>
                </div>
              )}
              {mode === 'update' && (
                <div className="border rounded-lg p-4 bg-gray-50">
                  <div className="flex items-center gap-2 text-gray-600 mb-2">
                    <AlertCircle className="w-5 h-5" />
                    <span className="font-medium">将被跳过</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-700">
                    {matchResults.unmatched.length} 条记录
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    未匹配的上传数据
                  </div>
                </div>
              )}
            </div>

            {/* 更新后结果预览 */}
            <div className="space-y-4">
              <Label className="text-base font-medium">更新后结果预览</Label>
              
              {/* 更新的记录 */}
              {matchResults.matched.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-blue-50 px-4 py-2 border-b">
                    <span className="font-medium text-blue-700">
                      更新的记录 ({matchResults.matched.reduce((sum, m) => sum + m.database.length, 0)} 条)
                    </span>
                  </div>
                  <div className="max-h-60 overflow-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">索引字段</th>
                          <th className="px-3 py-2 text-left font-medium">更新字段</th>
                          <th className="px-3 py-2 text-left font-medium">原值</th>
                          <th className="px-3 py-2 text-left font-medium">新值</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matchResults.matched.slice(0, 10).flatMap((m, mIdx) =>
                          m.database.slice(0, 3).map((dbRecord, dbIdx) => {
                            const activeUpdates = updateMappings.filter(um => um.uploadField && um.dbField);
                            return activeUpdates.map((um, umIdx) => {
                              const uploadValue = String(m.upload[um.uploadField] ?? '');
                              const dbValue = String(dbRecord[um.dbField as keyof typeof dbRecord] ?? '');
                              const dbFieldLabel = DATABASE_FIELDS.find(f => f.key === um.dbField)?.label || um.dbField;
                              const hasChange = uploadValue !== dbValue;
                              return (
                                <tr key={`${mIdx}-${dbIdx}-${umIdx}`} className="border-t">
                                  {umIdx === 0 && (
                                    <td 
                                      rowSpan={activeUpdates.length}
                                      className="px-3 py-2 text-gray-600 align-top"
                                    >
                                      {indexMappings.filter(im => im.uploadField && im.dbField).map(im => 
                                        `${DATABASE_FIELDS.find(f => f.key === im.dbField)?.label}: ${String(m.upload[im.uploadField] || '')}`
                                      ).join(', ')}
                                    </td>
                                  )}
                                  <td className="px-3 py-2">{dbFieldLabel}</td>
                                  <td className={`px-3 py-2 ${hasChange ? 'text-gray-500' : 'text-gray-900'}`}>
                                    {dbValue ?? '-'}
                                  </td>
                                  <td className={`px-3 py-2 font-medium ${hasChange ? 'text-green-600' : 'text-gray-900'}`}>
                                    {uploadValue ?? '-'}
                                    {hasChange && <span className="ml-1 text-xs">(变更)</span>}
                                  </td>
                                </tr>
                              );
                            });
                          })
                        ).flat().slice(0, 50)}
                      </tbody>
                    </table>
                  </div>
                  {(matchResults.matched.length > 10 || matchResults.matched.some(m => m.database.length > 3)) && (
                    <div className="px-4 py-2 bg-gray-50 border-t text-sm text-gray-500">
                      显示前10条上传记录的前3条匹配记录
                    </div>
                  )}
                </div>
              )}

              {/* 新增的记录 (upsert模式) */}
              {mode === 'upsert' && matchResults.unmatched.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-green-50 px-4 py-2 border-b">
                    <span className="font-medium text-green-700">
                      新增的记录 ({matchResults.unmatched.length} 条)
                    </span>
                  </div>
                  <div className="max-h-40 overflow-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          {indexMappings.filter(m => m.uploadField && m.dbField).map((m, idx) => (
                            <th key={idx} className="px-3 py-2 text-left font-medium">
                              {DATABASE_FIELDS.find(f => f.key === m.dbField)?.label || m.dbField}
                            </th>
                          ))}
                          {updateMappings.filter(m => m.uploadField && m.dbField).map((m, idx) => (
                            <th key={idx} className="px-3 py-2 text-left font-medium">
                              {DATABASE_FIELDS.find(f => f.key === m.dbField)?.label || m.dbField}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matchResults.unmatched.slice(0, 5).map((record, idx) => (
                          <tr key={idx} className="border-t">
                            {indexMappings.filter(m => m.uploadField && m.dbField).map((m, i) => (
                              <td key={i} className="px-3 py-2">{String(record[m.uploadField] ?? '-')}</td>
                            ))}
                            {updateMappings.filter(m => m.uploadField && m.dbField).map((m, i) => (
                              <td key={i} className="px-3 py-2">{String(record[m.uploadField] ?? '-')}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {matchResults.unmatched.length > 5 && (
                    <div className="px-4 py-2 bg-gray-50 border-t text-sm text-gray-500">
                      显示前5条
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 更新字段预览 */}
            <div className="space-y-2">
              <Label className="text-base font-medium">更新字段</Label>
              <div className="flex flex-wrap gap-2">
                {updateMappings.filter(m => m.uploadField && m.dbField).map((m, idx) => (
                  <span key={idx} className="px-3 py-1 bg-gray-100 rounded-full text-sm">
                    {m.uploadField} → {DATABASE_FIELDS.find(f => f.key === m.dbField)?.label || m.dbField}
                  </span>
                ))}
              </div>
            </div>

            {/* 操作说明 */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {mode === 'update' ? (
                  <span>
                    将更新 <strong>{matchResults.matched.reduce((sum, m) => sum + m.database.length, 0)}</strong> 条数据库记录，
                    跳过 <strong>{matchResults.unmatched.length}</strong> 条未匹配的上传数据。
                  </span>
                ) : (
                  <span>
                    将更新 <strong>{matchResults.matched.reduce((sum, m) => sum + m.database.length, 0)}</strong> 条数据库记录，
                    新增 <strong>{matchResults.unmatched.length}</strong> 条新记录。
                  </span>
                )}
              </AlertDescription>
            </Alert>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                上一步
              </Button>
              <Button 
                onClick={executeOperation}
                disabled={isLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                {isLoading ? '执行中...' : `确认${mode === 'update' ? '更新' : '更新并新增'}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
