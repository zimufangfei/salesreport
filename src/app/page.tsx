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
import { RefreshCw, Loader2 } from 'lucide-react';

interface SalesDataItem {
  id: number;
  year: number;
  quarter: number;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  target_value: number;
  actual_value: number;
  region?: string;
  china_zone?: string;
  person_name?: string;
}

export default function DashboardPage() {
  const [year, setYear] = useState(getCurrentQuarter().year);
  const [quarter, setQuarter] = useState<number | null>(getCurrentQuarter().quarter); // 默认当前季度
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [availableYears, setAvailableYears] = useState<number[]>([2026, 2025, 2024]);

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

  // 获取可用年份
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const res = await fetch('/api/sales/meta');
        const data = await res.json();
        if (data.years && data.years.length > 0) {
          setAvailableYears(data.years);
          // 如果当前年份不在可用年份中，自动选择第一个可用年份
          if (!data.years.includes(year)) {
            setYear(data.years[0]);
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
    const fetchData = async () => {
      setLoading(true);
      try {
        // 构建查询参数
        let url = `/api/sales/data?year=${year}`;
        if (quarter !== null) {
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

  // 准备地图数据 - 按大区聚合后映射到省份
  const prepareMapData = (metricType: MetricType) => {
    const provinces = Object.keys(PROVINCE_TO_CHINA_ZONE);
    
    // 先按大区聚合数据
    const regionData: Record<string, { target: number; actual: number }> = {};
    salesData.forEach(d => {
      if (d.metric_type === metricType && d.region) {
        if (!regionData[d.region]) {
          regionData[d.region] = { target: 0, actual: 0 };
        }
        regionData[d.region].target += Number(d.target_value) || 0;
        regionData[d.region].actual += Number(d.actual_value) || 0;
      }
    });
    
    return provinces.map(province => {
      const regionName = PROVINCE_TO_REGION[province];
      const chinaZone = PROVINCE_TO_CHINA_ZONE[province];
      
      // 使用大区聚合数据
      const regionSummary = regionData[regionName] || { target: 0, actual: 0 };
      const rate = regionSummary.target > 0 ? regionSummary.actual / regionSummary.target : 0;

      return {
        name: province,
        value: regionSummary.actual,
        target: regionSummary.target,
        actual: regionSummary.actual,
        rate: rate,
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

  // 计算汇总 - 从所有数据聚合
  const calculateSummary = (dimensionType: DimensionType, metricType: MetricType) => {
    const filteredData = salesData.filter(d => 
      d.metric_type === metricType
    );
    
    const totalTarget = filteredData.reduce((sum, d) => sum + Number(d.target_value), 0);
    const totalActual = filteredData.reduce((sum, d) => sum + Number(d.actual_value), 0);
    const rate = totalTarget > 0 ? totalActual / totalTarget : 0;
    
    return { target: totalTarget, actual: totalActual, rate };
  };

  // 年份选项 - 使用动态获取的年份
  const yearOptions = availableYears;
  const quarterOptions: (number | null)[] = [null, 1, 2, 3, 4]; // null 表示全部

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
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
                  value={quarter === null ? 'all' : String(quarter)} 
                  onValueChange={(v) => setQuarter(v === 'all' ? null : Number(v) as 1 | 2 | 3 | 4)}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {quarterOptions.map(q => (
                      <SelectItem key={q === null ? 'all' : q} value={q === null ? 'all' : String(q)}>
                        {q === null ? '全部' : `Q${q}`}
                      </SelectItem>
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
          {(['hospital_implant', 'channel_sales', 'new_hospital'] as MetricType[]).map(metric => {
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

        {/* 中国区汇总 */}
        {(() => {
          // 计算中国区汇总：南北中国区之和
          const chinaSummary: Record<string, { target: number; actual: number }> = {};
          
          ['北中国区', '南中国区'].forEach(zone => {
            const leaderName = zone === '北中国区' ? '陈璀' : '刘伟';
            const leaderData = salesData.filter(d => d.person_name === leaderName);
            const zoneRegions = salesData.filter(d => d.china_zone === zone && d.dimension_type === 'region');
            
            // 新医院开发：取各大区之和
            const newHospitalData = zoneRegions.filter(d => d.metric_type === 'new_hospital');
            newHospitalData.forEach(d => {
              if (!chinaSummary['new_hospital']) {
                chinaSummary['new_hospital'] = { target: 0, actual: 0 };
              }
              chinaSummary['new_hospital'].target += Number(d.target_value) || 0;
              chinaSummary['new_hospital'].actual += Number(d.actual_value) || 0;
            });
            
            // 其他指标：取负责人个人业绩
            leaderData.forEach(d => {
              if (d.metric_type !== 'new_hospital') {
                if (!chinaSummary[d.metric_type]) {
                  chinaSummary[d.metric_type] = { target: 0, actual: 0 };
                }
                chinaSummary[d.metric_type].target += Number(d.target_value) || 0;
                chinaSummary[d.metric_type].actual += Number(d.actual_value) || 0;
              }
            });
          });
          
          return (
            <Card>
              <CardHeader>
                <CardTitle>中国区汇总</CardTitle>
                <CardDescription>
                  {quarter ? `${year}年 Q${quarter}` : `${year}年 全年`} · 南北中国区之和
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
                      const summary = chinaSummary[metric] || { target: 0, actual: 0 };
                      const rate = summary.target > 0 ? summary.actual / summary.target : 0;
                      const rating = getAchievementRating(rate);
                      
                      return (
                        <TableRow key={metric}>
                          <TableCell className="font-medium">
                            {MetricTypeLabels[metric].replace('-PFO', '')}
                          </TableCell>
                          <TableCell className="text-right">{formatNumber(summary.target)}</TableCell>
                          <TableCell className="text-right">{formatNumber(summary.actual)}</TableCell>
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
        })()}

        {/* 南北中国区对比 */}
        <Card>
          <CardHeader>
            <CardTitle>南北中国区对比</CardTitle>
            <CardDescription>
              {quarter ? `${year}年 Q${quarter}` : `${year}年 全年`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {['北中国区', '南中国区'].map(zone => {
                // 新医院开发：取该区域内各大区的目标/业绩之和
                // 其他指标：取负责人个人业绩
                const leaderName = zone === '北中国区' ? '陈璀' : '刘伟';
                const leaderData = salesData.filter(d => d.person_name === leaderName);
                const zoneRegions = salesData.filter(d => d.china_zone === zone && d.dimension_type === 'region');
                
                // 按指标聚合
                const metricSummary: Record<string, { target: number; actual: number }> = {};
                
                // 新医院开发指标：取各大区之和
                const newHospitalData = zoneRegions.filter(d => d.metric_type === 'new_hospital');
                newHospitalData.forEach(d => {
                  if (!metricSummary['new_hospital']) {
                    metricSummary['new_hospital'] = { target: 0, actual: 0 };
                  }
                  metricSummary['new_hospital'].target += Number(d.target_value) || 0;
                  metricSummary['new_hospital'].actual += Number(d.actual_value) || 0;
                });
                
                // 其他指标：取负责人个人业绩
                leaderData.forEach(d => {
                  if (d.metric_type !== 'new_hospital') {
                    if (!metricSummary[d.metric_type]) {
                      metricSummary[d.metric_type] = { target: 0, actual: 0 };
                    }
                    metricSummary[d.metric_type].target += Number(d.target_value) || 0;
                    metricSummary[d.metric_type].actual += Number(d.actual_value) || 0;
                  }
                });
                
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
                        新医院开发：各大区之和；其他：负责人个人业绩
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
                            const summary = metricSummary[metric] || { target: 0, actual: 0 };
                            const rate = summary.target > 0 ? summary.actual / summary.target : 0;
                            const rating = getAchievementRating(rate);
                            
                            return (
                              <TableRow key={metric}>
                                <TableCell className="font-medium">
                                  {MetricTypeLabels[metric].replace('-PFO', '')}
                                </TableCell>
                                <TableCell className="text-right">{formatNumber(summary.target)}</TableCell>
                                <TableCell className="text-right">{formatNumber(summary.actual)}</TableCell>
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
