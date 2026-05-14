'use client';

import { useState, useEffect, useMemo } from 'react';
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
  formatNumber, formatRate, getAchievementRating, getPreviousQuarter
} from '@/types/sales';
import { Loader2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  LabelList,
  ResponsiveContainer,
  Cell,
} from 'recharts';

interface SalesDataItem {
  id: number;
  year: number;
  quarter: number;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  target_value: number;
  actual_value: number;
  china_zone?: string;
  region?: string;
  position_type?: string;
  person_name?: string;
}

type TabType = 'china' | 'china_zone' | 'region' | 'person';

export default function PerformancePage() {
  const prevQuarter = getPreviousQuarter();
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [year, setYear] = useState<number | null>(prevQuarter.year);
  const [quarter, setQuarter] = useState<number | null>(prevQuarter.quarter); // 默认上一季度
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('china');

  const metrics: MetricType[] = ['channel_sales', 'new_hospital', 'hospital_implant'];

  // 获取可用年份
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const res = await fetch('/api/sales/meta');
        const data = await res.json();
        const years = data.years || [];
        setAvailableYears(years);
        if (years.length > 0) {
          // 如果当前年份不在列表中，选择列表中的第一个
          if (!years.includes(prevQuarter.year)) {
            setYear(years[0]);
          }
        }
      } catch (error) {
        console.error('获取元数据失败:', error);
      }
    };
    fetchMeta();
  }, []);

  // 获取销售数据
  useEffect(() => {
    if (!year) return;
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

  // 聚合计算中国区数据
  // 新医院开发：取各大区经理业绩之和
  // 其他指标：取南北中国区负责人业绩之和
  const chinaZoneAggregated = useMemo(() => {
    const result: Record<MetricType, { target: number; actual: number }> = {
      channel_sales: { target: 0, actual: 0 },
      new_hospital: { target: 0, actual: 0 },
      hospital_implant: { target: 0, actual: 0 },
    };
    
    // 新医院开发：取各大区经理的数据
    salesData
      .filter(item => item.position_type === '大区经理' && item.metric_type === 'new_hospital')
      .forEach(item => {
        result.new_hospital.target += Number(item.target_value) || 0;
        result.new_hospital.actual += Number(item.actual_value) || 0;
      });
    
    // 其他指标：取南北中国区负责人的数据
    salesData
      .filter(item => item.position_type === '高级大区经理' && item.metric_type !== 'new_hospital')
      .forEach(item => {
        result[item.metric_type].target += Number(item.target_value) || 0;
        result[item.metric_type].actual += Number(item.actual_value) || 0;
      });
    
    return result;
  }, [salesData]);

  // 聚合计算南北中国区数据
  const chinaZoneData = useMemo(() => {
    const result: Record<string, Record<MetricType, { target: number; actual: number }>> = {};
    
    salesData.forEach(item => {
      const zone = item.china_zone || '未知';
      if (!result[zone]) {
        result[zone] = {
          channel_sales: { target: 0, actual: 0 },
          new_hospital: { target: 0, actual: 0 },
          hospital_implant: { target: 0, actual: 0 },
        };
      }
      result[zone][item.metric_type].target += Number(item.target_value) || 0;
      result[zone][item.metric_type].actual += Number(item.actual_value) || 0;
    });
    
    return result;
  }, [salesData]);

  // 聚合计算大区数据
  const regionData = useMemo(() => {
    const result: Record<string, Record<MetricType, { target: number; actual: number }>> = {};
    
    salesData.forEach(item => {
      const region = item.region || item.dimension_name;
      if (!result[region]) {
        result[region] = {
          channel_sales: { target: 0, actual: 0 },
          new_hospital: { target: 0, actual: 0 },
          hospital_implant: { target: 0, actual: 0 },
        };
      }
      result[region][item.metric_type].target += Number(item.target_value) || 0;
      result[region][item.metric_type].actual += Number(item.actual_value) || 0;
    });
    
    return result;
  }, [salesData]);

  // 个人数据
  const personData = useMemo(() => {
    const result: Record<string, Record<MetricType, { target: number; actual: number }>> = {};
    
    salesData.filter(d => d.dimension_type === 'person').forEach(item => {
      const name = item.person_name || item.dimension_name;
      if (!result[name]) {
        result[name] = {
          channel_sales: { target: 0, actual: 0 },
          new_hospital: { target: 0, actual: 0 },
          hospital_implant: { target: 0, actual: 0 },
        };
      }
      result[name][item.metric_type].target += Number(item.target_value) || 0;
      result[name][item.metric_type].actual += Number(item.actual_value) || 0;
    });
    
    return result;
  }, [salesData]);

  // 准备图表数据
  const prepareChartData = (dataMap: Record<string, Record<MetricType, { target: number; actual: number }>>, metricType: MetricType) => {
    return Object.entries(dataMap).map(([name, metrics]) => ({
      name,
      target: metrics[metricType].target,
      actual: metrics[metricType].actual,
      rate: metrics[metricType].target > 0 ? metrics[metricType].actual / metrics[metricType].target : 0,
    }));
  };

  // 准备中国区图表数据
  const prepareChinaChartData = (metricType: MetricType) => {
    const data = chinaZoneAggregated[metricType];
    return [{
      name: '中国区',
      target: data.target,
      actual: data.actual,
      rate: data.target > 0 ? data.actual / data.target : 0,
    }];
  };

  // 准备季度趋势数据
  const prepareQuarterTrend = () => {
    const quarterMap: Record<number, Record<MetricType, { target: number; actual: number }>> = {
      1: { channel_sales: { target: 0, actual: 0 }, new_hospital: { target: 0, actual: 0 }, hospital_implant: { target: 0, actual: 0 } },
      2: { channel_sales: { target: 0, actual: 0 }, new_hospital: { target: 0, actual: 0 }, hospital_implant: { target: 0, actual: 0 } },
      3: { channel_sales: { target: 0, actual: 0 }, new_hospital: { target: 0, actual: 0 }, hospital_implant: { target: 0, actual: 0 } },
      4: { channel_sales: { target: 0, actual: 0 }, new_hospital: { target: 0, actual: 0 }, hospital_implant: { target: 0, actual: 0 } },
    };
    
    salesData.forEach(item => {
      const q = item.quarter as 1 | 2 | 3 | 4;
      if (quarterMap[q]) {
        quarterMap[q][item.metric_type].target += Number(item.target_value) || 0;
        quarterMap[q][item.metric_type].actual += Number(item.actual_value) || 0;
      }
    });
    
    return [1, 2, 3, 4].map(q => ({
      quarter: `Q${q}`,
      ...quarterMap[q],
    }));
  };

  const quarterTrendData = prepareQuarterTrend();

  return (
    <div className="container mx-auto px-4 py-6">
      {/* 筛选条件 */}
      <Card className="mb-6">
        <CardContent className="pt-6">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">年度：</span>
                <Select value={year?.toString() || ''} onValueChange={(v) => setYear(Number(v))}>
                  <SelectTrigger className="w-[120px]">
                    <SelectValue placeholder="选择年度" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableYears.map(y => (
                      <SelectItem key={y} value={y.toString()}>{y}年</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">季度：</span>
                <Select 
                  value={quarter?.toString() || 'all'} 
                  onValueChange={(v) => setQuarter(v === 'all' ? null : Number(v))}
                >
                  <SelectTrigger className="w-[120px]">
                    <SelectValue placeholder="选择季度" />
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
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabType)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="china">中国区</TabsTrigger>
            <TabsTrigger value="china_zone">南北中国区</TabsTrigger>
            <TabsTrigger value="region">大区</TabsTrigger>
            <TabsTrigger value="person">个人</TabsTrigger>
          </TabsList>

          {/* 中国区 */}
          <TabsContent value="china" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>中国区业绩汇总</CardTitle>
                <CardDescription>
                  {year}年{quarter ? `Q${quarter}` : '全年'}数据
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {metrics.map(metric => {
                    const data = chinaZoneAggregated[metric];
                    const rate = data.target > 0 ? data.actual / data.target : 0;
                    return (
                      <Card key={metric}>
                        <CardContent className="pt-4">
                          <h4 className="font-medium mb-2">{MetricTypeLabels[metric]}</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">目标：</span>
                              <span className="font-medium">{formatNumber(data.target)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">业绩：</span>
                              <span className="font-medium text-green-600">{formatNumber(data.actual)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">达成率：</span>
                              <span className={`font-medium ${rate >= 1 ? 'text-green-600' : rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'}`}>
                                {formatRate(rate)}
                              </span>
                            </div>
                            <Progress value={Math.min(rate * 100, 100)} className="h-2" />
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
            
            {/* 中国区图表展示 */}
            <Card>
              <CardHeader>
                <CardTitle>中国区业绩分析</CardTitle>
                <CardDescription>目标与业绩对比、达成率可视化</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* 目标与业绩对比柱状图 */}
                  <div className="space-y-3">
                    <h4 className="font-medium text-center">目标与业绩对比</h4>
                    <div className="h-[280px]" style={{ width: '100%' }}>
                      <ResponsiveContainer>
                        <BarChart
                          data={metrics.map(metric => ({
                            name: MetricTypeLabels[metric].replace('-PFO', ''),
                            目标: chinaZoneAggregated[metric].target,
                            业绩: chinaZoneAggregated[metric].actual,
                          }))}
                          margin={{ top: 30, right: 30, left: 40, bottom: 5 }}
                          barCategoryGap="30%"
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatNumber(v)} />
                          <RechartsTooltip 
                            formatter={(value: number) => formatNumber(value)}
                          />
                          <Legend />
                          <Bar dataKey="目标" fill="#94a3b8" name="目标" barSize={24}>
                            <LabelList position="top" style={{ fontSize: 10, fill: '#64748b' }} formatter={(v: number) => formatNumber(v)} />
                          </Bar>
                          <Bar dataKey="业绩" fill="#3b82f6" name="业绩" barSize={24}>
                            <LabelList position="top" style={{ fontSize: 10, fill: '#3b82f6' }} formatter={(v: number) => formatNumber(v)} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  
                  {/* 达成率柱状图 */}
                  <div className="space-y-3">
                    <h4 className="font-medium text-center">达成率对比（%）</h4>
                    <div className="h-[280px]" style={{ width: '100%' }}>
                      <ResponsiveContainer>
                        <BarChart
                          data={metrics.map(metric => {
                            const data = chinaZoneAggregated[metric];
                            const rate = data.target > 0 ? (data.actual / data.target) * 100 : 0;
                            return {
                              name: MetricTypeLabels[metric].replace('-PFO', ''),
                              达成率: Math.min(rate, 150),
                              原始达成率: rate,
                            };
                          })}
                          margin={{ top: 30, right: 30, left: 40, bottom: 5 }}
                          barCategoryGap="30%"
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} domain={[0, 150]} tickFormatter={(v) => `${v}%`} />
                          <RechartsTooltip 
                            formatter={(value: number, name: string) => name === '原始达成率' ? `${value.toFixed(1)}%` : `${value.toFixed(1)}%`}
                          />
                          <Legend formatter={() => '达成率'} />
                          <Bar 
                            dataKey="达成率" 
                            name="达成率"
                            barSize={32}
                          >
                            <LabelList 
                              dataKey="原始达成率" 
                              position="top" 
                              style={{ fontSize: 10, fill: '#374151' }} 
                              formatter={(v: number) => `${v.toFixed(1)}%`} 
                            />
                            {metrics.map((metric, index) => {
                              const data = chinaZoneAggregated[metric];
                              const rate = data.target > 0 ? data.actual / data.target : 0;
                              return (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={rate >= 1 ? '#22c55e' : rate >= 0.8 ? '#eab308' : '#ef4444'} 
                                />
                              );
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
                
                {/* 达成率进度条展示 */}
                <div className="mt-6 space-y-4">
                  <h4 className="font-medium">达成率详情</h4>
                  {metrics.map(metric => {
                    const data = chinaZoneAggregated[metric];
                    const rate = data.target > 0 ? data.actual / data.target : 0;
                    const ratePercent = Math.min(rate * 100, 100);
                    return (
                      <div key={metric} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span>{MetricTypeLabels[metric]}</span>
                          <span className={rate >= 1 ? 'text-green-600 font-medium' : rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'}>
                            {formatRate(rate)}
                          </span>
                        </div>
                        <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${
                              rate >= 1 ? 'bg-green-500' : rate >= 0.8 ? 'bg-yellow-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${ratePercent}%` }}
                          />
                          {rate >= 1 && (
                            <div className="absolute inset-0 flex items-center justify-end pr-2">
                              <span className="text-xs text-white font-medium">✓ 达标</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 南北中国区 */}
          <TabsContent value="china_zone" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData(chinaZoneData, metric);
              return (
                <Card key={metric}>
                  <CardHeader>
                    <CardTitle>{MetricTypeLabels[metric]}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {chartData.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <TargetActualChart data={chartData} title="目标与业绩对比" />
                        <AchievementRateChart data={chartData} title="达成率对比" />
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">暂无数据</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* 大区 */}
          <TabsContent value="region" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData(regionData, metric);
              return (
                <Card key={metric}>
                  <CardHeader>
                    <CardTitle>{MetricTypeLabels[metric]}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {chartData.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <TargetActualChart data={chartData} title="目标与业绩对比" />
                        <AchievementRateChart data={chartData} title="达成率对比" />
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">暂无数据</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* 个人 */}
          <TabsContent value="person" className="space-y-4">
            {metrics.map(metric => {
              const chartData = prepareChartData(personData, metric);
              return (
                <Card key={metric}>
                  <CardHeader>
                    <CardTitle>{MetricTypeLabels[metric]}</CardTitle>
                    <CardDescription>共 {chartData.length} 人</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {chartData.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <TargetActualChart data={chartData.slice(0, 10)} title="目标与业绩对比（前10）" />
                        <AchievementRateChart data={chartData.slice(0, 10)} title="达成率对比（前10）" />
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">暂无数据</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>
    </div>
  );
}
