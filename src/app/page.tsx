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
  type MetricType, type DimensionType, type Quarter,
  formatNumber, formatRate, getAchievementRating, getCurrentQuarter, getPreviousQuarter 
} from '@/types/sales';
import { PROVINCE_TO_CHINA_ZONE, PROVINCE_TO_REGION, CHINA_ZONES, REGIONS } from '@/lib/constants/regions';
import { RefreshCw, Loader2 } from 'lucide-react';
import { PageNavigation } from '@/components/ui/page-navigation';
import { useDevice } from '@/contexts/device-context';

interface SalesDataItem {
  id: number;
  year: number;
  quarter: Quarter;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  target_value: number;
  actual_value: number;
  region?: string;
  china_zone?: string;
  person_name?: string;
  position_type?: string;
}

export default function DashboardPage() {
  const { isMobile } = useDevice();
  const [year, setYear] = useState(getCurrentQuarter().year);
  const [quarter, setQuarter] = useState<Quarter | null>(getPreviousQuarter().quarter); // 默认上一季度
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [yearlyData, setYearlyData] = useState<SalesDataItem[]>([]); // 全年数据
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

  // 获取全年数据（用于年度目标达成进度）
  useEffect(() => {
    const fetchYearlyData = async () => {
      try {
        const res = await fetch(`/api/sales/data?year=${year}`);
        const data = await res.json();
        setYearlyData(data.data || []);
      } catch (error) {
        console.error('获取全年数据失败:', error);
      }
    };
    fetchYearlyData();
  }, [year]);

  // 准备地图数据 - 只取大区经理的数据
  const prepareMapData = (metricType: MetricType) => {
    const provinces = Object.keys(PROVINCE_TO_CHINA_ZONE);
    
    // 只取大区经理的数据，按大区聚合
    const regionData: Record<string, { target: number; actual: number }> = {};
    salesData
      .filter(d => d.position_type === '大区经理')  // 只取大区经理数据
      .forEach(d => {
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

  // 计算年度目标达成进度（中国区、南中国区、北中国区）
  const calculateYearlyProgressByZone = (metricType: MetricType) => {
    const result: Record<string, { target: number; actual: number; rate: number }> = {
      '中国区': { target: 0, actual: 0, rate: 0 },
      '南中国区': { target: 0, actual: 0, rate: 0 },
      '北中国区': { target: 0, actual: 0, rate: 0 },
    };
    
    if (metricType === 'new_hospital') {
      // 新医院开发：大区经理之和
      yearlyData
        .filter(d => d.position_type === '大区经理' && d.metric_type === metricType)
        .forEach(d => {
          const zone = d.china_zone;
          if (zone === '南中国区' || zone === '北中国区') {
            result[zone].target += Number(d.target_value) || 0;
            result[zone].actual += Number(d.actual_value) || 0;
          }
        });
      // 中国区 = 南北中国区之和
      result['中国区'].target = result['南中国区'].target + result['北中国区'].target;
      result['中国区'].actual = result['南中国区'].actual + result['北中国区'].actual;
    } else {
      // 医院植入量、渠道销售：region='南中国区'/'北中国区' 的数据
      yearlyData
        .filter(d => d.metric_type === metricType && (d.region === '南中国区' || d.region === '北中国区'))
        .forEach(d => {
          const zone = d.region as string;
          if (zone === '南中国区' || zone === '北中国区') {
            result[zone].target += Number(d.target_value) || 0;
            result[zone].actual += Number(d.actual_value) || 0;
          }
        });
      // 中国区 = 南北中国区之和
      result['中国区'].target = result['南中国区'].target + result['北中国区'].target;
      result['中国区'].actual = result['南中国区'].actual + result['北中国区'].actual;
    }
    
    // 计算达成率
    Object.keys(result).forEach(zone => {
      const r = result[zone];
      r.rate = r.target > 0 ? r.actual / r.target : 0;
    });
    
    return result;
  };

  const yearlyProgress = {
    hospital_implant: calculateYearlyProgressByZone('hospital_implant'),
    new_hospital: calculateYearlyProgressByZone('new_hospital'),
    channel_sales: calculateYearlyProgressByZone('channel_sales'),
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
  const quarterOptions: (Quarter | null)[] = [null, 'Q1', 'Q2', 'Q3', 'Q4']; // null 表示全部

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* 时间选择器 */}
      <Card>
        <CardContent className="py-2">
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
                  value={quarter === null ? 'all' : quarter} 
                  onValueChange={(v) => setQuarter(v === 'all' ? null : v as Quarter)}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {quarterOptions.map(q => (
                      <SelectItem key={q === null ? 'all' : q} value={q === null ? 'all' : q}>
                        {q === null ? '全部' : q}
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

        {/* 年度目标达成进度 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">年度目标达成进度</CardTitle>
            <CardDescription>中国区及南北中国区年度累计业绩占年度目标的比例</CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`grid grid-cols-1 ${isMobile ? '' : 'md:grid-cols-3'} gap-6`}>
              {/* 医院植入量 */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-blue-600">医院植入量</h4>
                <div className="space-y-2">
                  {['中国区', '南中国区', '北中国区'].map((zone) => {
                    const data = yearlyProgress.hospital_implant[zone];
                    if (!data) return null;
                    const isChina = zone === '中国区';
                    return (
                      <div key={zone} className={`space-y-1.5 ${isChina ? 'bg-blue-50 p-3 rounded-lg mb-2' : 'px-3 py-1'}`}>
                        <div className="flex justify-between text-xs">
                          <span className={isChina ? 'font-bold' : ''}>{zone}</span>
                          <span>
                            <span className={data.rate >= 1 ? 'text-green-600 font-medium' : data.rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'}>
                              {formatRate(data.rate)}
                            </span>
                            <span className="text-gray-700"> ({formatNumber(data.actual)}/{formatNumber(data.target)})</span>
                          </span>
                        </div>
                        <Progress 
                          value={Math.min(data.rate * 100, 100)} 
                          className={`${isChina ? 'h-5' : 'h-3'} ${data.rate >= 1 ? '[&>div]:bg-green-500' : data.rate >= 0.8 ? '[&>div]:bg-yellow-500' : '[&>div]:bg-red-500'}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 渠道销售 */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-purple-600">渠道销售</h4>
                <div className="space-y-2">
                  {['中国区', '南中国区', '北中国区'].map((zone) => {
                    const data = yearlyProgress.channel_sales[zone];
                    if (!data) return null;
                    const isChina = zone === '中国区';
                    return (
                      <div key={zone} className={`space-y-1.5 ${isChina ? 'bg-purple-50 p-3 rounded-lg mb-2' : 'px-3 py-1'}`}>
                        <div className="flex justify-between text-xs">
                          <span className={isChina ? 'font-bold' : ''}>{zone}</span>
                          <span>
                            <span className={data.rate >= 1 ? 'text-green-600 font-medium' : data.rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'}>
                              {formatRate(data.rate)}
                            </span>
                            <span className="text-gray-700"> ({formatNumber(data.actual)}/{formatNumber(data.target)})</span>
                          </span>
                        </div>
                        <Progress 
                          value={Math.min(data.rate * 100, 100)} 
                          className={`${isChina ? 'h-5' : 'h-3'} ${data.rate >= 1 ? '[&>div]:bg-green-500' : data.rate >= 0.8 ? '[&>div]:bg-yellow-500' : '[&>div]:bg-red-500'}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 新医院开发 */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-orange-600">新医院开发</h4>
                <div className="space-y-2">
                  {['中国区', '南中国区', '北中国区'].map((zone) => {
                    const data = yearlyProgress.new_hospital[zone];
                    if (!data) return null;
                    const isChina = zone === '中国区';
                    return (
                      <div key={zone} className={`space-y-1.5 ${isChina ? 'bg-orange-50 p-3 rounded-lg mb-2' : 'px-3 py-1'}`}>
                        <div className="flex justify-between text-xs">
                          <span className={isChina ? 'font-bold' : ''}>{zone}</span>
                          <span>
                            <span className={data.rate >= 1 ? 'text-green-600 font-medium' : data.rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'}>
                              {formatRate(data.rate)}
                            </span>
                            <span className="text-gray-700"> ({formatNumber(data.actual)}/{formatNumber(data.target)})</span>
                          </span>
                        </div>
                        <Progress 
                          value={Math.min(data.rate * 100, 100)} 
                          className={`${isChina ? 'h-5' : 'h-3'} ${data.rate >= 1 ? '[&>div]:bg-green-500' : data.rate >= 0.8 ? '[&>div]:bg-yellow-500' : '[&>div]:bg-red-500'}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 中国地图展示 */}
        <ChinaMaps data={mapData} year={year} quarter={quarter} />

        {/* 中国区汇总 */}
        {(() => {
          // 计算中国区汇总：南北中国区之和
          const chinaSummary: Record<string, { target: number; actual: number }> = {};
          
          // 医院植入量和渠道销售：取 region='南中国区' 或 '北中国区' 的数据之和
          const zoneData = salesData.filter(d => d.region === '南中国区' || d.region === '北中国区');
          zoneData.forEach(d => {
            if (d.metric_type !== 'new_hospital') { // 新医院开发单独处理
              if (!chinaSummary[d.metric_type]) {
                chinaSummary[d.metric_type] = { target: 0, actual: 0 };
              }
              chinaSummary[d.metric_type].target += Number(d.target_value) || 0;
              chinaSummary[d.metric_type].actual += Number(d.actual_value) || 0;
            }
          });
          
          // 新医院开发：取各大区经理数据之和
          const regionManagers = salesData.filter(d => d.position_type === '大区经理' && d.metric_type === 'new_hospital');
          chinaSummary['new_hospital'] = { target: 0, actual: 0 };
          regionManagers.forEach(d => {
            chinaSummary['new_hospital'].target += Number(d.target_value) || 0;
            chinaSummary['new_hospital'].actual += Number(d.actual_value) || 0;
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
            <div className={`grid grid-cols-1 ${isMobile ? '' : 'md:grid-cols-2'} gap-6`}>
              {['北中国区', '南中国区'].map(zone => {
                // 取 region='南中国区'/'北中国区' 的数据（不限制 position_type）
                const zoneData = salesData.filter(d => d.region === zone);
                
                // 按指标聚合
                const metricSummary: Record<string, { target: number; actual: number }> = {};
                zoneData.forEach(d => {
                  if (d.metric_type !== 'new_hospital') { // 新医院开发单独处理
                    if (!metricSummary[d.metric_type]) {
                      metricSummary[d.metric_type] = { target: 0, actual: 0 };
                    }
                    metricSummary[d.metric_type].target += Number(d.target_value) || 0;
                    metricSummary[d.metric_type].actual += Number(d.actual_value) || 0;
                  }
                });
                
                // 新医院开发：取该区域内各大区经理数据之和
                const zoneRegions = salesData.filter(d => 
                  d.position_type === '大区经理' && 
                  d.metric_type === 'new_hospital' && 
                  d.china_zone === zone
                );
                metricSummary['new_hospital'] = { target: 0, actual: 0 };
                zoneRegions.forEach(d => {
                  metricSummary['new_hospital'].target += Number(d.target_value) || 0;
                  metricSummary['new_hospital'].actual += Number(d.actual_value) || 0;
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
                        区域负责人业绩数据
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
      <PageNavigation />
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
