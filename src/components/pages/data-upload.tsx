'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Trash2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { MetricType, DimensionType, Quarter } from '@/types/sales';
import { MetricTypeLabels, DimensionTypeLabels } from '@/types/sales';

interface ParsedData {
  year: number;
  quarter: Quarter;
  metricType: MetricType;
  dimensionType: DimensionType;
  records: {
    dimensionName: string;
    target: number;
    actual: number;
  }[];
}

export default function DataUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ success: boolean; message: string } | null>(null);
  const [manualEntry, setManualEntry] = useState({
    year: new Date().getFullYear(),
    quarter: 1 as Quarter,
    metricType: 'hospital_implant' as MetricType,
    dimensionType: 'china_zone' as DimensionType,
    dimensionName: '',
    target: 0,
    actual: 0,
  });
  const [manualRecords, setManualRecords] = useState<typeof manualEntry[]>([]);

  // 解析上传的文件
  const parseFile = useCallback(async (file: File) => {
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

      // 假设文件格式：第一行是标题，包含 年份、季度、维度名称、目标、业绩
      // 或者用户手动选择年份、季度、指标类型后上传
      setUploadResult({ success: true, message: `文件解析成功，共 ${jsonData.length - 1} 条数据` });
    } catch (error) {
      setUploadResult({ success: false, message: '文件解析失败，请检查文件格式' });
    }
  }, []);

  // 处理文件上传
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      parseFile(selectedFile);
    }
  };

  // 提交数据到后端
  const handleSubmit = async () => {
    if (!parsedData && manualRecords.length === 0) {
      setUploadResult({ success: false, message: '没有数据可上传' });
      return;
    }

    setUploading(true);
    try {
      const records = manualRecords.map(r => ({
        year: r.year,
        quarter: r.quarter,
        metric_type: r.metricType,
        dimension_type: r.dimensionType,
        dimension_name: r.dimensionName,
        target_value: r.target,
        actual_value: r.actual,
      }));

      const response = await fetch('/api/sales/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      });

      const result = await response.json();
      
      if (response.ok) {
        setUploadResult({ success: true, message: `数据上传成功，共 ${result.count} 条` });
        setManualRecords([]);
      } else {
        setUploadResult({ success: false, message: result.error || '上传失败' });
      }
    } catch (error) {
      setUploadResult({ success: false, message: '网络错误，请重试' });
    } finally {
      setUploading(false);
    }
  };

  // 添加手动记录
  const addManualRecord = () => {
    if (manualEntry.dimensionName && manualEntry.target > 0) {
      setManualRecords([...manualRecords, { ...manualEntry }]);
      setManualEntry({ ...manualEntry, dimensionName: '', target: 0, actual: 0 });
    }
  };

  // 删除记录
  const removeRecord = (index: number) => {
    setManualRecords(manualRecords.filter((_, i) => i !== index));
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">数据上传</h1>
      </div>

      <Tabs defaultValue="file">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="file">文件上传</TabsTrigger>
          <TabsTrigger value="manual">手动录入</TabsTrigger>
        </TabsList>

        <TabsContent value="file" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>上传 Excel 文件</CardTitle>
              <CardDescription>
                支持 .xlsx 和 .xls 格式，文件应包含年份、季度、维度名称、目标值、业绩值等列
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
                    <FileSpreadsheet className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium mb-2">
                      {file ? file.name : '点击或拖拽文件到此处上传'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      支持 Excel 文件格式
                    </p>
                  </label>
                </div>

                {uploadResult && (
                  <Alert variant={uploadResult.success ? 'default' : 'destructive'}>
                    {uploadResult.success ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                    <AlertDescription>{uploadResult.message}</AlertDescription>
                  </Alert>
                )}

                <Button 
                  onClick={handleSubmit} 
                  disabled={!file || uploading}
                  className="w-full"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {uploading ? '上传中...' : '上传数据'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 文件格式说明 */}
          <Card>
            <CardHeader>
              <CardTitle>文件格式说明</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>列名</TableHead>
                    <TableHead>说明</TableHead>
                    <TableHead>示例</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>年份</TableCell>
                    <TableCell>数据年份</TableCell>
                    <TableCell>2024</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>季度</TableCell>
                    <TableCell>1-4</TableCell>
                    <TableCell>1</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>指标类型</TableCell>
                    <TableCell>医院植入量/新医院开发/渠道销售</TableCell>
                    <TableCell>医院植入量</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>维度类型</TableCell>
                    <TableCell>中国区/南北中国区/大区/省区/个人</TableCell>
                    <TableCell>大区</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>维度名称</TableCell>
                    <TableCell>具体名称</TableCell>
                    <TableCell>华北一区</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>目标值</TableCell>
                    <TableCell>季度目标</TableCell>
                    <TableCell>1000</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>业绩值</TableCell>
                    <TableCell>实际完成</TableCell>
                    <TableCell>850</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>手动录入数据</CardTitle>
              <CardDescription>
                逐条录入销售目标和业绩数据
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <Label>年份</Label>
                  <Input
                    type="number"
                    value={manualEntry.year}
                    onChange={(e) => setManualEntry({ ...manualEntry, year: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label>季度</Label>
                  <Select
                    value={String(manualEntry.quarter)}
                    onValueChange={(v) => setManualEntry({ ...manualEntry, quarter: Number(v) as Quarter })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Q1</SelectItem>
                      <SelectItem value="2">Q2</SelectItem>
                      <SelectItem value="3">Q3</SelectItem>
                      <SelectItem value="4">Q4</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>指标类型</Label>
                  <Select
                    value={manualEntry.metricType}
                    onValueChange={(v) => setManualEntry({ ...manualEntry, metricType: v as MetricType })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(MetricTypeLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>维度类型</Label>
                  <Select
                    value={manualEntry.dimensionType}
                    onValueChange={(v) => setManualEntry({ ...manualEntry, dimensionType: v as DimensionType })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(DimensionTypeLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <Label>维度名称</Label>
                  <Input
                    value={manualEntry.dimensionName}
                    onChange={(e) => setManualEntry({ ...manualEntry, dimensionName: e.target.value })}
                    placeholder="如：华北一区"
                  />
                </div>
                <div>
                  <Label>目标值</Label>
                  <Input
                    type="number"
                    value={manualEntry.target}
                    onChange={(e) => setManualEntry({ ...manualEntry, target: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label>业绩值</Label>
                  <Input
                    type="number"
                    value={manualEntry.actual}
                    onChange={(e) => setManualEntry({ ...manualEntry, actual: Number(e.target.value) })}
                  />
                </div>
              </div>

              <Button onClick={addManualRecord} className="mb-4">
                添加记录
              </Button>

              {manualRecords.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>年份</TableHead>
                      <TableHead>季度</TableHead>
                      <TableHead>指标</TableHead>
                      <TableHead>维度</TableHead>
                      <TableHead>目标</TableHead>
                      <TableHead>业绩</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {manualRecords.map((record, index) => (
                      <TableRow key={index}>
                        <TableCell>{record.year}</TableCell>
                        <TableCell>Q{record.quarter}</TableCell>
                        <TableCell>{MetricTypeLabels[record.metricType]}</TableCell>
                        <TableCell>{record.dimensionName}</TableCell>
                        <TableCell>{record.target}</TableCell>
                        <TableCell>{record.actual}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => removeRecord(index)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <Button 
                onClick={handleSubmit} 
                disabled={manualRecords.length === 0 || uploading}
                className="w-full mt-4"
              >
                <Upload className="mr-2 h-4 w-4" />
                {uploading ? '上传中...' : `上传 ${manualRecords.length} 条数据`}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
