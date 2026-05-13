'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { RankingChart } from '@/components/charts/sales-charts';
import { 
  MetricTypeLabels,
  type MetricType, type DimensionType,
  formatNumber, formatRate, getAchievementRating, getCurrentQuarter
} from '@/types/sales';
import { ArrowLeft, Loader2, Trophy, Medal } from 'lucide-react';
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

export default function RankingPage() {
  const [year, setYear] = useState(getCurrentQuarter().year);
  const [quarter, setQuarter] = useState(getCurrentQuarter().quarter);
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesDataItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('hospital_implant');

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

  // 计算排名
  const calculateRanking = (
    metricType: MetricType, 
    dimensionType: DimensionType, 
    sortBy: 'achievement' | 'actual'
  ) => {
    const data = salesData.filter(d => 
      d.metric_type === metricType && d.dimension_type === dimensionType
    );

    const ranked = data.map(d => ({
      name: d.dimension_name,
      target: Number(d.target_value),
      actual: Number(d.actual_value),
      rate: Number(d.target_value) > 0 ? Number(d.actual_value) / Number(d.target_value) : 0,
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

  const yearOptions = [2024, 2023, 2022, 2021];

  // 获取排名图标
  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-slate-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <span className="text-muted-foreground">{rank}</span>;
  };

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
              <h1 className="text-xl font-bold text-slate-800">季度销售龙虎榜</h1>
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
                <Select value={String(quarter)} onValueChange={(v) => setQuarter(Number(v) as 1 | 2 | 3 | 4)}>
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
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

        {/* 指标选项卡 */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="hospital_implant">医院植入量</TabsTrigger>
            <TabsTrigger value="new_hospital">新医院开发</TabsTrigger>
            <TabsTrigger value="channel_sales">渠道销售</TabsTrigger>
            <TabsTrigger value="achievement">达成率一览</TabsTrigger>
          </TabsList>

          {/* 医院植入量 */}
          <TabsContent value="hospital_implant" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RankingSection
                title="南北中国区排名"
                description="按达成率排名"
                data={calculateRanking('hospital_implant', 'china_zone', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区经理排名"
                description="按达成率排名"
                data={calculateRanking('hospital_implant', 'region', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculateRanking('hospital_implant', 'province', 'achievement')}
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
                data={calculateRanking('new_hospital', 'china_zone', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区经理排名"
                description="按达成率排名"
                data={calculateRanking('new_hospital', 'region', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculateRanking('new_hospital', 'province', 'achievement')}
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
                data={calculateRanking('channel_sales', 'china_zone', 'achievement')}
                getRankIcon={getRankIcon}
              />
              <RankingSection
                title="大区经理排名"
                description="按达成率排名"
                data={calculateRanking('channel_sales', 'region', 'achievement')}
                getRankIcon={getRankIcon}
              />
            </div>
            <RankingSection
              title="省区经理/代表排名"
              description="按达成率排名"
              data={calculateRanking('channel_sales', 'province', 'achievement')}
              getRankIcon={getRankIcon}
              showAll
            />
          </TabsContent>

          {/* 达成率一览 */}
          <TabsContent value="achievement" className="space-y-6">
            {(['china_zone', 'region', 'province'] as DimensionType[]).map(dimType => (
              <Card key={dimType}>
                <CardHeader>
                  <CardTitle>
                    {dimType === 'china_zone' ? '南北中国区' : 
                     dimType === 'region' ? '大区' : '省区'}达成率排名
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <RankingChart
                    data={calculateRanking('hospital_implant', dimType, 'achievement')}
                    title="医院植入量达成率"
                    sortBy="achievement"
                  />
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>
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
              const rating = getAchievementRating(item.rate);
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
                      <span className={`font-bold ${rating.color}`}>
                        {formatRate(item.rate)}
                      </span>
                      <Badge variant="outline" className={rating.color}>
                        {rating.label}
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

// 简单的 Button 组件
function Button({ children, variant, size, asChild, ...props }: any) {
  if (asChild) {
    // asChild 模式：直接返回 children，children 应该是一个可点击元素（如 Link）
    return children;
  }
  return <button {...props}>{children}</button>;
}
