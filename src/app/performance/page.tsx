'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  TargetActualChart, AchievementRateChart, QuarterTrendChart, QuarterShareChart, KPICards 
} from '@/components/charts/sales-charts';
import { 
  MetricTypeLabels, DimensionTypeLabels,
  type MetricType, type DimensionType,
  formatNumber, formatRate, getAchievementRating, getCurrentQuarter
} from '@/types/sales';
import { CHINA_ZONES, REGIONS, PROVINCE_MANAGERS } from '@/lib/constants/regions';
import { ArrowLeft, Loader2 } from 'lucide-react';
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

export default function PerformancePage() {
  const [year, setYear] = useState(getCurrentQuarter().year);
  const [quarter, setQuarter] = useState<number | null>(null); // null 表示全年
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [activeTab, setActiveTab] = useState<DimensionType>('china');

  // 获取销售数据
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        let url = `/api/sales/data?year=${year}`;
        if (quarter) {
          url += `&quarter=${quarter}`;
        }
        const res = await fetch(url);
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

  // 计算指定维度的数据
  const getDimensionData = (dimensionType: DimensionType, metricType: MetricType) => {
    return salesData.filter(d => 
      d.dimension_type === dimensionType && d.metric_type === metricType
    );
  };

  // 准备图表数据
  const prepareChartData = (dimensionType: DimensionType, metricType: MetricType) => {
    const data = getDimensionData(dimensionType, metricType);
    return data.map(d => ({
      name: d.dimension_name,
      target: Number(d.target_value),
      actual: Number(d.actual_value),
      rate: Number(d.target_value) > 0 ? Number(d.actual_value) / Number(d.target_value) : 0,
    }));
  };

  // 准备季度趋势数据
  const prepareQuarterTrend = (dimensionName: string, metricType: MetricType) => {
    const data = salesData.filter(d => 
      d.dimension_name === dimensionName && d.metric_type === metricType
    );
    return [1, 2, 3, 4].map(q => {
      const qData = data.find(d => d.quarter === q);
      return {
        quarter: q,
        target: qData ? Number(qData.target_value) : 0,
        actual: qData ? Number(qData.actual_value) : 0,
        rate: qData && Number(qData.target_value) > 0 
          ? Number(qData.actual_value) / Number(qData.target_value) 
          : 0,
      };
    });
  };

  // 计算汇总
  const calculateTotal = (dimensionType: DimensionType, metricType: MetricType) => {
    const data = getDimensionData(dimensionType, metricType);
    const target = data.reduce((sum, d) => sum + Number(d.target_value), 0);
    const actual = data.reduce((sum, d) => sum + Number(d.actual_value), 0);
    return { target, actual, rate: target > 0 ? actual / target : 0 };
  };

  const yearOptions = [2024, 2023, 2022, 2021];
  const metrics: MetricType[] = ['hospital_implant', 'new_hospital', 'channel_sales'];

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
              <h1 className="text-xl font-bold text-slate-800">销售业绩展示</h1>
            </div>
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
                <Select 
                  value={quarter ? String(quarter) : 'all'} 
                  onValueChange={(v) => setQuarter(v === 'all' ? null : Number(v))}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全年</SelectItem>
                    {[1, 2, 3, 4].map(q => (
                      <SelectItem key={q} value={String(q)}>Q{q}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {loading && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">加载中...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 维度选项卡 */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as DimensionType)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="china">中国区</TabsTrigger>
            <TabsTrigger value="china_zone">南北中国区</TabsTrigger>
            <TabsTrigger value="region">大区</TabsTrigger>
            <TabsTrigger value="province">省区</TabsTrigger>
          </TabsList>

          {/* 中国区 */}
          <TabsContent value="china" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData('china_zone', metric);
              const quarterData = prepareQuarterTrend('中国区', metric);
              
              return (
                <div key={metric} className="space-y-4">
                  <h3 className="text-lg font-semibold">{MetricTypeLabels[metric]}</h3>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <TargetActualChart 
                      data={chartData} 
                      title="年度目标与累计业绩" 
                    />
                    <AchievementRateChart 
                      data={chartData} 
                      title="达成率对比" 
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <QuarterTrendChart 
                      data={quarterData} 
                      title="季度趋势" 
                    />
                    <QuarterShareChart 
                      data={quarterData} 
                      title="季度目标占比" 
                    />
                  </div>
                </div>
              );
            })}
          </TabsContent>

          {/* 南北中国区 */}
          <TabsContent value="china_zone" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData('china_zone', metric);
              
              return (
                <div key={metric} className="space-y-4">
                  <h3 className="text-lg font-semibold">{MetricTypeLabels[metric]}</h3>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <TargetActualChart 
                      data={chartData} 
                      title="年度目标与累计业绩" 
                    />
                    <AchievementRateChart 
                      data={chartData} 
                      title="达成率对比" 
                    />
                  </div>
                </div>
              );
            })}
          </TabsContent>

          {/* 大区 */}
          <TabsContent value="region" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData('region', metric);
              
              return (
                <div key={metric} className="space-y-4">
                  <h3 className="text-lg font-semibold">{MetricTypeLabels[metric]}</h3>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <TargetActualChart 
                      data={chartData} 
                      title="年度目标与累计业绩" 
                    />
                    <AchievementRateChart 
                      data={chartData} 
                      title="达成率对比" 
                    />
                  </div>
                </div>
              );
            })}
          </TabsContent>

          {/* 省区 */}
          <TabsContent value="province" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData('province', metric);
              
              return (
                <div key={metric} className="space-y-4">
                  <h3 className="text-lg font-semibold">{MetricTypeLabels[metric]}</h3>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <TargetActualChart 
                      data={chartData} 
                      title="年度目标与累计业绩" 
                    />
                    <AchievementRateChart 
                      data={chartData} 
                      title="达成率对比" 
                    />
                  </div>
                </div>
              );
            })}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
