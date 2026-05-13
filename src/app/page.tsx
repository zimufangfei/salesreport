'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import ChinaMaps from '@/components/charts/china-map';
import { TargetActualChart, AchievementRateChart, KPICards, QuarterTrendChart } from '@/components/charts/sales-charts';
import { 
  MetricTypeLabels, DimensionTypeLabels, 
  type MetricType, type DimensionType, 
  formatNumber, formatRate, getAchievementRating, getCurrentQuarter 
} from '@/types/sales';
import { PROVINCE_TO_CHINA_ZONE, PROVINCE_TO_REGION, CHINA_ZONES, REGIONS } from '@/lib/constants/regions';
import { LayoutDashboard, Upload, BarChart3, Trophy, Table as TableIcon, RefreshCw, Loader2 } from 'lucide-react';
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
}

export default function DashboardPage() {
  const [year, setYear] = useState(getCurrentQuarter().year);
  const [quarter, setQuarter] = useState(getCurrentQuarter().quarter);
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [initialized, setInitialized] = useState(false);

  // 初始化数据
  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('/api/init');
        const data = await res.json();
        setInitialized(data.initialized || data.success);
      } catch (error) {
        console.error('初始化失败:', error);
      }
    };
    init();
  }, []);

  // 获取销售数据
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/sales/data?year=${year}&quarter=${quarter}`);
        const data = await res.json();
        setSalesData(data.data || []);
      } catch (error) {
        console.error('获取数据失败:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [year, quarter]);

  // 准备地图数据
  const prepareMapData = (metricType: MetricType) => {
    const provinces = Object.keys(PROVINCE_TO_CHINA_ZONE);
    return provinces.map(province => {
      const regionName = PROVINCE_TO_REGION[province];
      const chinaZone = PROVINCE_TO_CHINA_ZONE[province];
      
      // 查找该省份数据
      const provinceData = salesData.find(d => 
        d.metric_type === metricType && 
        d.dimension_type === 'province' && 
        d.dimension_name === province
      );

      return {
        name: province,
        value: provinceData?.actual_value || 0,
        target: provinceData?.target_value || 0,
        actual: provinceData?.actual_value || 0,
        rate: provinceData && provinceData.target_value > 0 
          ? provinceData.actual_value / provinceData.target_value 
          : 0,
        region: regionName,
        chinaZone: chinaZone,
      };
    });
  };

  const mapData = {
    hospital_implant: prepareMapData('hospital_implant'),
    new_hospital: prepareMapData('new_hospital'),
    channel_sales: prepareMapData('channel_sales'),
  };

  // 计算中国区汇总
  const calculateSummary = (dimensionType: DimensionType, metricType: MetricType) => {
    const filteredData = salesData.filter(d => 
      d.dimension_type === dimensionType && d.metric_type === metricType
    );
    
    const totalTarget = filteredData.reduce((sum, d) => sum + Number(d.target_value), 0);
    const totalActual = filteredData.reduce((sum, d) => sum + Number(d.actual_value), 0);
    const rate = totalTarget > 0 ? totalActual / totalTarget : 0;
    
    return { target: totalTarget, actual: totalActual, rate };
  };

  // 年份选项
  const yearOptions = [2024, 2023, 2022, 2021];
  const quarterOptions = [1, 2, 3, 4];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 顶部导航 */}
      <header className="bg-white border-b sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-bold text-slate-800">销售业绩分析报表</h1>
              <Badge variant={initialized ? 'default' : 'secondary'}>
                {initialized ? '已初始化' : '初始化中...'}
              </Badge>
            </div>
            
            <nav className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/"><LayoutDashboard className="h-4 w-4 mr-1" />仪表盘</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/upload"><Upload className="h-4 w-4 mr-1" />数据上传</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/performance"><BarChart3 className="h-4 w-4 mr-1" />业绩分析</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/ranking"><Trophy className="h-4 w-4 mr-1" />龙虎榜</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/table"><Table className="h-4 w-4 mr-1" />数据表格</Link>
              </Button>
            </nav>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* 时间选择器 */}
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">年份:</span>
                <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map(y => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">季度:</span>
                <Select value={String(quarter)} onValueChange={(v) => setQuarter(Number(v) as 1 | 2 | 3 | 4)}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {quarterOptions.map(q => (
                      <SelectItem key={q} value={String(q)}>Q{q}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => {
                  const current = getCurrentQuarter();
                  setYear(current.year);
                  setQuarter(current.quarter);
                }}
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                当前季度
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

        {/* 中国地图展示 */}
        <ChinaMaps data={mapData} year={year} quarter={quarter} />

        {/* 快速概览 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['hospital_implant', 'new_hospital', 'channel_sales'] as MetricType[]).map(metric => {
            const summary = calculateSummary('china_zone', metric);
            const rating = getAchievementRating(summary.rate);
            
            return (
              <Card key={metric}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{MetricTypeLabels[metric]}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">目标:</span>
                      <span className="font-medium">{formatNumber(summary.target)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">业绩:</span>
                      <span className="font-medium text-blue-600">{formatNumber(summary.actual)}</span>
                    </div>
                    <div className="flex justify-between text-sm items-center">
                      <span className="text-muted-foreground">达成率:</span>
                      <div className="flex items-center gap-2">
                        <span className={`font-bold ${rating.color}`}>{formatRate(summary.rate)}</span>
                        <Badge variant="outline" className={rating.color}>{rating.label}</Badge>
                      </div>
                    </div>
                    <Progress value={Math.min(summary.rate * 100, 100)} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* 南北中国区对比 */}
        <Card>
          <CardHeader>
            <CardTitle>南北中国区对比</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {['北中国区', '南中国区'].map(zone => {
                const zoneData = salesData.filter(d => 
                  d.dimension_name === zone && d.dimension_type === 'china_zone'
                );
                
                return (
                  <Card key={zone} className="border-2">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: zone === '北中国区' ? '#3b82f6' : '#22c55e' }}
                        />
                        {zone}
                      </CardTitle>
                      <CardDescription>
                        负责人: {zone === '北中国区' ? '陈璀' : '刘伟'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table className="text-sm">
                        <TableHeader>
                          <TableRow>
                            <TableHead>指标</TableHead>
                            <TableHead className="text-right">目标</TableHead>
                            <TableHead className="text-right">业绩</TableHead>
                            <TableHead className="text-right">达成率</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(['hospital_implant', 'new_hospital', 'channel_sales'] as MetricType[]).map(metric => {
                            const data = zoneData.find(d => d.metric_type === metric);
                            const target = data?.target_value || 0;
                            const actual = data?.actual_value || 0;
                            const rate = target > 0 ? actual / target : 0;
                            const rating = getAchievementRating(rate);
                            
                            return (
                              <TableRow key={metric}>
                                <TableCell className="font-medium">
                                  {MetricTypeLabels[metric].replace('-PFO', '')}
                                </TableCell>
                                <TableCell className="text-right">{formatNumber(target)}</TableCell>
                                <TableCell className="text-right">{formatNumber(actual)}</TableCell>
                                <TableCell className={`text-right font-bold ${rating.color}`}>
                                  {formatRate(rate)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

// 简单的 Table 组件
function Table({ className, children, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return <table className={`w-full ${className}`} {...props}>{children}</table>;
}

function TableHeader({ className, children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={className} {...props}>{children}</thead>;
}

function TableBody({ className, children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...props}>{children}</tbody>;
}

function TableRow({ className, children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={`border-b ${className}`} {...props}>{children}</tr>;
}

function TableHead({ className, children, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={`p-2 text-left font-medium ${className}`} {...props}>{children}</th>;
}

function TableCell({ className, children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={`p-2 ${className}`} {...props}>{children}</td>;
}
