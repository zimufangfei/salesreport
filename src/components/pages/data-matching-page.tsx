'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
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
  { key: 'region', label: '区域', type: 'string' },
  { key: 'position_type', label: '职位类别', type: 'string' },
  { key: 'china_zone', label: '南北中国区', type: 'string' },
  { key: 'target_value', label: '季度目标', type: 'number' },
  { key: 'actual_value', label: '季度业绩', type: 'number' },
  { key: 'metric_type', label: '指标类型', type: 'string' },
  { key: 'unit', label: '单位', type: 'string' },
];

// 默认索引字段
const DEFAULT_INDEX_FIELDS = ['year', 'quarter', 'metric_name', 'person_name'];

interface UploadRecord {
  [key: string]: any;
}

interface DatabaseRecord {
  id: number;
  [key: string]: any;
}

interface DataMatchingPageProps {
  uploadData: UploadRecord[];
  mode: 'update' | 'upsert';
  onBack: () => void;
  onComplete: (result: any) => void;
}

export function DataMatchingPage({ uploadData, mode, onBack, onComplete }: DataMatchingPageProps) {
  const router = useRouter();
  const [step, setStep] = useState(1); // 1: 索引字段选择, 2: 修改字段选择, 3: 预览确认
  
  // 索引字段状态
  const [indexFields, setIndexFields] = useState<string[]>(DEFAULT_INDEX_FIELDS);
  const [indexFieldMappings, setIndexFieldMappings] = useState<Record<string, string>>({});
  
  // 修改字段状态
  const [modifyFields, setModifyFields] = useState<string[]>(['target_value', 'actual_value']);
  const [modifyFieldMappings, setModifyFieldMappings] = useState<Record<string, string>>({});
  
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

  // 初始化字段映射
  useEffect(() => {
    const mappings: Record<string, string> = {};
    indexFields.forEach(field => {
      // 尝试自动匹配同名或相似字段
      const uploadField = uploadFields.find(f => 
        f.toLowerCase() === field.toLowerCase() ||
        f.toLowerCase().includes(field.toLowerCase()) ||
        field.toLowerCase().includes(f.toLowerCase())
      );
      if (uploadField) {
        mappings[field] = uploadField;
      }
    });
    setIndexFieldMappings(mappings);
  }, [indexFields, uploadFields]);

  useEffect(() => {
    const mappings: Record<string, string> = {};
    modifyFields.forEach(field => {
      const uploadField = uploadFields.find(f => 
        f.toLowerCase() === field.toLowerCase() ||
        f.toLowerCase().includes(field.toLowerCase()) ||
        field.toLowerCase().includes(f.toLowerCase())
      );
      if (uploadField) {
        mappings[field] = uploadField;
      }
    });
    setModifyFieldMappings(mappings);
  }, [modifyFields, uploadFields]);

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

  // 执行匹配
  const performMatch = () => {
    const matched: { upload: UploadRecord; database: DatabaseRecord[] }[] = [];
    const unmatched: UploadRecord[] = [];

    uploadData.forEach(uploadRecord => {
      // 构建匹配条件
      const conditions: Record<string, any> = {};
      let allConditionsMet = true;

      indexFields.forEach(dbField => {
        const uploadField = indexFieldMappings[dbField];
        if (uploadField && uploadRecord[uploadField] !== undefined) {
          conditions[dbField] = uploadRecord[uploadField];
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
          return dbRecord[key] == value; // 使用 == 而非 === 以允许类型转换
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
      const updates: any[] = [];
      const inserts: any[] = [];

      matchResults.matched.forEach(({ upload, database }) => {
        database.forEach(dbRecord => {
          const updateData: any = { id: dbRecord.id };
          modifyFields.forEach(dbField => {
            const uploadField = modifyFieldMappings[dbField];
            if (uploadField && upload[uploadField] !== undefined) {
              updateData[dbField] = upload[uploadField];
            }
          });
          if (Object.keys(updateData).length > 1) {
            updates.push(updateData);
          }
        });
      });

      // 对于 upsert 模式，未匹配的记录需要插入
      if (mode === 'upsert') {
        matchResults.unmatched.forEach(upload => {
          const insertData: any = {};
          [...indexFields, ...modifyFields].forEach(dbField => {
            const uploadField = indexFieldMappings[dbField] || modifyFieldMappings[dbField];
            if (uploadField && upload[uploadField] !== undefined) {
              insertData[dbField] = upload[uploadField];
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
      }

      onComplete({
        success: true,
        updatedCount: updates.length,
        insertedCount: inserts.length,
      });
    } catch (error: any) {
      onComplete({
        success: false,
        error: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 添加索引字段
  const addIndexField = (field: string) => {
    if (!indexFields.includes(field)) {
      setIndexFields([...indexFields, field]);
    }
  };

  // 移除索引字段
  const removeIndexField = (field: string) => {
    setIndexFields(indexFields.filter(f => f !== field));
    const newMappings = { ...indexFieldMappings };
    delete newMappings[field];
    setIndexFieldMappings(newMappings);
  };

  // 添加修改字段
  const addModifyField = (field: string) => {
    if (!modifyFields.includes(field)) {
      setModifyFields([...modifyFields, field]);
    }
  };

  // 移除修改字段
  const removeModifyField = (field: string) => {
    setModifyFields(modifyFields.filter(f => f !== field));
    const newMappings = { ...modifyFieldMappings };
    delete newMappings[field];
    setModifyFieldMappings(newMappings);
  };

  // 可选择的字段（未被选中的）
  const availableIndexFields = DATABASE_FIELDS.filter(f => !indexFields.includes(f.key));
  const availableModifyFields = DATABASE_FIELDS.filter(f => !modifyFields.includes(f.key));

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
        <span className={step === 1 ? 'text-blue-600 font-medium' : 'text-gray-500'}>选择索引字段</span>
        <span className={step === 2 ? 'text-blue-600 font-medium' : 'text-gray-500'}>选择修改字段</span>
        <span className={step === 3 ? 'text-blue-600 font-medium' : 'text-gray-500'}>预览确认</span>
      </div>

      {/* 步骤1: 选择索引字段 */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              步骤1: 选择索引字段
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                索引字段用于匹配上传数据与数据库记录。系统将通过这些字段查找需要更新的记录。
              </AlertDescription>
            </Alert>

            {/* 已选择的索引字段 */}
            <div className="space-y-4">
              <Label className="text-base font-medium">已选择的索引字段</Label>
              <div className="flex flex-wrap gap-2">
                {indexFields.map(field => {
                  const fieldInfo = DATABASE_FIELDS.find(f => f.key === field);
                  return (
                    <Badge key={field} variant="secondary" className="px-3 py-1">
                      {fieldInfo?.label || field}
                      <button
                        onClick={() => removeIndexField(field)}
                        className="ml-2 hover:text-red-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            </div>

            {/* 添加索引字段 */}
            {availableIndexFields.length > 0 && (
              <div className="space-y-2">
                <Label>添加索引字段</Label>
                <Select onValueChange={addIndexField}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择要添加的字段" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableIndexFields.map(field => (
                      <SelectItem key={field.key} value={field.key}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* 字段映射 */}
            <div className="space-y-4">
              <Label className="text-base font-medium">字段映射设置</Label>
              <div className="border rounded-lg divide-y">
                {indexFields.map(dbField => {
                  const fieldInfo = DATABASE_FIELDS.find(f => f.key === dbField);
                  return (
                    <div key={dbField} className="flex items-center justify-between p-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{fieldInfo?.label || dbField}</Badge>
                        <span className="text-sm text-gray-500">(数据库字段)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">=</span>
                        <Select
                          value={indexFieldMappings[dbField] || ''}
                          onValueChange={(value) => {
                            setIndexFieldMappings({ ...indexFieldMappings, [dbField]: value });
                          }}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue placeholder="选择上传字段" />
                          </SelectTrigger>
                          <SelectContent>
                            {uploadFields.map(field => (
                              <SelectItem key={field} value={field}>
                                {field}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="text-sm text-gray-500">(上传文件字段)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={onBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                返回
              </Button>
              <Button 
                onClick={() => setStep(2)}
                disabled={indexFields.length === 0 || Object.keys(indexFieldMappings).length !== indexFields.length}
              >
                下一步
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 步骤2: 选择修改字段 */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5" />
              步骤2: 选择修改字段
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                修改字段是指需要更新的字段。系统将用上传文件中的数据替换匹配到的数据库记录中的对应字段值。
              </AlertDescription>
            </Alert>

            {/* 已选择的修改字段 */}
            <div className="space-y-4">
              <Label className="text-base font-medium">已选择的修改字段</Label>
              <div className="flex flex-wrap gap-2">
                {modifyFields.map(field => {
                  const fieldInfo = DATABASE_FIELDS.find(f => f.key === field);
                  return (
                    <Badge key={field} variant="secondary" className="px-3 py-1">
                      {fieldInfo?.label || field}
                      <button
                        onClick={() => removeModifyField(field)}
                        className="ml-2 hover:text-red-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            </div>

            {/* 添加修改字段 */}
            {availableModifyFields.length > 0 && (
              <div className="space-y-2">
                <Label>添加修改字段</Label>
                <Select onValueChange={addModifyField}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择要添加的字段" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableModifyFields.map(field => (
                      <SelectItem key={field.key} value={field.key}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* 字段映射 */}
            <div className="space-y-4">
              <Label className="text-base font-medium">字段映射设置</Label>
              <div className="border rounded-lg divide-y">
                {modifyFields.map(dbField => {
                  const fieldInfo = DATABASE_FIELDS.find(f => f.key === dbField);
                  return (
                    <div key={dbField} className="flex items-center justify-between p-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{fieldInfo?.label || dbField}</Badge>
                        <span className="text-sm text-gray-500">(数据库字段)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">=</span>
                        <Select
                          value={modifyFieldMappings[dbField] || ''}
                          onValueChange={(value) => {
                            setModifyFieldMappings({ ...modifyFieldMappings, [dbField]: value });
                          }}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue placeholder="选择上传字段" />
                          </SelectTrigger>
                          <SelectContent>
                            {uploadFields.map(field => (
                              <SelectItem key={field} value={field}>
                                {field}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="text-sm text-gray-500">(上传文件字段)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                上一步
              </Button>
              <Button 
                onClick={performMatch}
                disabled={modifyFields.length === 0 || isLoading}
              >
                {isLoading ? '匹配中...' : '执行匹配'}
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
            {/* 匹配结果统计 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border rounded-lg p-4">
                <div className="flex items-center gap-2 text-green-600 mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-medium">匹配成功</span>
                </div>
                <div className="text-3xl font-bold">{matchResults.matched.length}</div>
                <div className="text-sm text-gray-500">条记录将被更新</div>
              </div>
              <div className="border rounded-lg p-4">
                <div className="flex items-center gap-2 text-orange-600 mb-2">
                  <AlertCircle className="w-5 h-5" />
                  <span className="font-medium">未匹配</span>
                </div>
                <div className="text-3xl font-bold">{matchResults.unmatched.length}</div>
                <div className="text-sm text-gray-500">
                  {mode === 'upsert' ? '条记录将被新增' : '条记录将被跳过'}
                </div>
              </div>
            </div>

            {/* 匹配详情表格 */}
            <div className="space-y-2">
              <Label className="text-base font-medium">匹配详情预览（前10条）</Label>
              <div className="border rounded-lg max-h-80 overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>上传数据</TableHead>
                      <TableHead>匹配的数据库记录</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {matchResults.matched.slice(0, 10).map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="max-w-xs">
                          <div className="text-xs space-y-1">
                            {Object.entries(item.upload).slice(0, 4).map(([k, v]) => (
                              <div key={k}>{k}: {String(v)}</div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs space-y-1">
                            {item.database.map((db, i) => (
                              <div key={i} className="text-green-600">
                                ID: {db.id} | {db.year}Q{db.quarter} | {db.person_name}
                              </div>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* 操作说明 */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {mode === 'update' ? (
                  <span>
                    将更新 <strong>{matchResults.matched.length}</strong> 条记录，
                    跳过 <strong>{matchResults.unmatched.length}</strong> 条未匹配的记录。
                  </span>
                ) : (
                  <span>
                    将更新 <strong>{matchResults.matched.length}</strong> 条记录，
                    新增 <strong>{matchResults.unmatched.length}</strong> 条未匹配的记录。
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
