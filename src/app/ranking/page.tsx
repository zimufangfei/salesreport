'use client';

import { useState, useEffect, Fragment } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { RankingChart } from '@/components/charts/sales-charts';
import { 
  MetricTypeLabels,
  type MetricType, type DimensionType, type Quarter,
  formatNumber, formatRate, getAchievementRating, getPerformanceGrade, getPreviousQuarter, getCurrentQuarter
} from '@/types/sales';
import { Loader2, Trophy, Medal, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageNavigation } from '@/components/ui/page-navigation';

interface SalesDataItem {
  id: number;
  year: number;
  quarter: Quarter;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  position_type?: string;
  person_name?: string;
  region?: string;
  china_zone?: string;
  target_value: number;
  actual_value: number;
}

export default function RankingPage() {
  const [year, setYear] = useState(getPreviousQuarter().year);
  const [quarter, setQuarter] = useState(getPreviousQuarter().quarter);
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('hospital_implant');
  const [yearOptions, setYearOptions] = useState<number[]>([]);

  // 获取年份列表
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const res = await fetch('/api/sales/meta');
        const data = await res.json();
        if (data.years && data.years.length > 0) {
          setYearOptions(data.years.sort((a: number, b: number) => b - a));
          // 如果当前年份不在列表中，选择列表中的第一个年份
          if (!data.years.includes(year)) {
            setYear(data.years[0]);
          }
        }
      } catch (error) {
        console.error('获取年份列表失败:', error);
      }
    };
    fetchMeta();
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

  // 所有大区列表
  const allRegions = ['华北一区', '华北二区', '西北区', '华东区', '华中区', '华南区', '西南区'];

  // 计算大区排名（使用 position_type='大区经理'）
  const calculateRegionRanking = (
    metricType: MetricType,
    sortBy: 'achievement' | 'actual'
  ) => {
    // 过滤大区经理数据
    const data = salesData.filter(d => 
      d.metric_type === metricType && 
      d.position_type === '大区经理'
    );

    const regionMap = new Map<string, { target: number; actual: number }>();
    
    // 初始化所有大区
    allRegions.forEach(region => {
      regionMap.set(region, { target: 0, actual: 0 });
    });
    
    // 填充有数据的大区
    data.forEach(d => {
      const region = d.region || '';
      if (regionMap.has(region)) {
        const existing = regionMap.get(region)!;
        regionMap.set(region, {
          target: existing.target + Number(d.target_value),
          actual: existing.actual + Number(d.actual_value),
        });
      }
    });
    
    const ranked = Array.from(regionMap.entries()).map(([name, values]) => ({
      name,
      target: values.target,
      actual: values.actual,
      rate: values.target > 0 ? values.actual / values.target : 0,
    }));

    ranked.sort((a, b) => {
      if (sortBy === 'achievement') {
        return b.rate - a.rate;
      }
      return b.actual - a.actual;
    });

    return ranked.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
  };

  // 计算个人排名（省区经理+销售代表）
  const calculatePersonRanking = (
    metricType: MetricType,
    sortBy: 'achievement' | 'actual'
  ) => {
    // 过滤省区经理和销售代表数据
    const data = salesData.filter(d => 
      d.metric_type === metricType && 
      d.position_type && 
      ['省区经理', '销售代表'].includes(d.position_type) &&
      d.person_name && 
      d.person_name.trim() !== '' && 
      d.person_name !== '空缺'
    );

    // 按人员聚合
    const personMap = new Map<string, { target: number; actual: number }>();
    
    data.forEach(d => {
      const name = d.person_name || '';
      if (!name || name === '空缺') return;
      
      if (!personMap.has(name)) {
        personMap.set(name, { target: 0, actual: 0 });
      }
      const existing = personMap.get(name)!;
      personMap.set(name, {
        target: existing.target + Number(d.target_value),
        actual: existing.actual + Number(d.actual_value),
      });
    });

    const ranked = Array.from(personMap.entries()).map(([name, values]) => ({
      name,
      target: values.target,
      actual: values.actual,
      rate: values.target > 0 ? values.actual / values.target : 0,
    }));

    ranked.sort((a, b) => {
      if (sortBy === 'achievement') {
        return b.rate - a.rate;
      }
      return b.actual - a.actual;
    });

    return ranked.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
  };

  // 计算南北中国区排名
  // 新医院开发：取该区域内各大区经理数据之和
  // 其他指标：取 region='南中国区'/'北中国区' 的数据
  const calculateChinaZoneRanking = (
    metricType: MetricType,
    sortBy: 'achievement' | 'actual'
  ) => {
    const result: { name: string; target: number; actual: number; rate: number }[] = [];
    
    if (metricType === 'new_hospital') {
      // 新医院开发：取各大区经理数据之和
      const zones = ['北中国区', '南中国区'];
      zones.forEach(zone => {
        const zoneData = salesData.filter(d => 
          d.metric_type === 'new_hospital' && 
          d.position_type === '大区经理' &&
          d.china_zone === zone
        );
        const target = zoneData.reduce((sum, d) => sum + Number(d.target_value), 0);
        const actual = zoneData.reduce((sum, d) => sum + Number(d.actual_value), 0);
        result.push({
          name: zone,
          target,
          actual,
          rate: target > 0 ? actual / target : 0,
        });
      });
    } else {
      // 其他指标：取 region='南中国区'/'北中国区' 的数据
      const zones = ['北中国区', '南中国区'];
      zones.forEach(zone => {
        const zoneData = salesData.filter(d => 
          d.metric_type === metricType && 
          d.region === zone
        );
        const target = zoneData.reduce((sum, d) => sum + Number(d.target_value), 0);
        const actual = zoneData.reduce((sum, d) => sum + Number(d.actual_value), 0);
        result.push({
          name: zone,
          target,
          actual,
          rate: target > 0 ? actual / target : 0,
        });
      });
    }

    result.sort((a, b) => {
      if (sortBy === 'achievement') {
        return b.rate - a.rate;
      }
      return b.actual - a.actual;
    });

    return result.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
  };

  // 获取排名图标
  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-slate-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <span className="text-muted-foreground">{rank}</span>;
  };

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
                <Select value={quarter} onValueChange={(v) => setQuarter(v as Quarter)}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['Q1', 'Q2', 'Q3', 'Q4'] as Quarter[]).map(q => (
                      <SelectItem key={q} value={q}>{q}</SelectItem>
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

        {/* 指标选项卡 */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="hospital_implant">医院植入量</TabsTrigger>
            <TabsTrigger value="channel_sales">渠道销售</TabsTrigger>
            <TabsTrigger value="new_hospital">新医院开发</TabsTrigger>
          </TabsList>

          {/* 医院植入量 */}
          <TabsContent value="hospital_implant" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RankingSection
                title="南北中国区排名"
                description="按达成率排名"
                data={calculateChinaZoneRanking('hospital_implant', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区排名"
                description="按达成率排名"
                data={calculateRegionRanking('hospital_implant', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculatePersonRanking('hospital_implant', 'achievement')}
              getRankIcon={getRankIcon}
              showAll
            />
          </TabsContent>

          {/* 渠道销售 */}
          <TabsContent value="channel_sales" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RankingSection
                title="南北中国区排名"
                description="按达成率排名"
                data={calculateChinaZoneRanking('channel_sales', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区排名"
                description="按达成率排名"
                data={calculateRegionRanking('channel_sales', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculatePersonRanking('channel_sales', 'achievement')}
              getRankIcon={getRankIcon}
              showAll
            />
          </TabsContent>

          {/* 新医院开发 */}
          <TabsContent value="new_hospital" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RankingSection
                title="南北中国区排名"
                description="按达成率排名"
                data={calculateChinaZoneRanking('new_hospital', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区排名"
                description="按达成率排名"
                data={calculateRegionRanking('new_hospital', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculatePersonRanking('new_hospital', 'achievement')}
              getRankIcon={getRankIcon}
              showAll
            />
          </TabsContent>
        </Tabs>
      <PageNavigation />
    </div>
  );
}

// 排名区块组件
function RankingSection({ 
  title, 
  description, 
  data, 
  getRankIcon,
  showAll = false 
}: { 
  title: string; 
  description: string; 
  data: { rank: number; name: string; target: number; actual: number; rate: number }[];
  getRankIcon: (rank: number) => React.ReactNode;
  showAll?: boolean;
}) {
  const displayData = showAll ? data : data.slice(0, 5);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">排名</TableHead>
              <TableHead>名称</TableHead>
              <TableHead className="text-right">目标</TableHead>
              <TableHead className="text-right">业绩</TableHead>
              <TableHead className="text-right">达成率</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayData.map((item) => {
              const grade = getPerformanceGrade(item.rate);
              return (
                <TableRow key={item.name}>
                  <TableCell className="text-center">
                    {getRankIcon(item.rank)}
                  </TableCell>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-right">{formatNumber(item.target)}</TableCell>
                  <TableCell className="text-right">{formatNumber(item.actual)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className={`font-bold ${grade.color}`}>
                        {formatRate(item.rate)}
                      </span>
                      <Badge variant="outline" className={`${grade.color} ${grade.bgColor}`}>
                        {grade.grade}-{grade.label}
                      </Badge>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
