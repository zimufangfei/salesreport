/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MetricTypeLabels, type MetricType, type Quarter, formatNumber, formatRate } from '@/types/sales';
import { ECHARTS_PROVINCE_MAP, PROVINCE_TO_CHINA_ZONE, PROVINCE_TO_REGION, getRegionColor, REGION_COLORS } from '@/lib/constants/regions';

// 中国地图 GeoJSON 缓存
let chinaMapGeoJson: any = null;
let mapRegistered = false;

interface ProvinceData {
  name: string;
  value: number;
  target: number;
  actual: number;
  rate: number;
  region: string;
  chinaZone: string;
}

interface ChinaMapsProps {
  data: {
    hospital_implant: ProvinceData[];
    new_hospital: ProvinceData[];
    channel_sales: ProvinceData[];
  };
  year: number;
  quarter: Quarter | null;
}

export default function ChinaMaps({ data, year, quarter }: ChinaMapsProps) {
  const [activeTab, setActiveTab] = useState<MetricType>('hospital_implant');
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const [hoverInfo, setHoverInfo] = useState<ProvinceData | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const metrics: MetricType[] = ['hospital_implant', 'channel_sales', 'new_hospital'];
  const currentData = data[activeTab];

  // 大区中心坐标（用于显示大区数据）
  const regionCenters: Record<string, [number, number]> = {
    '华北一区': [118, 42],
    '华北二区': [114, 36],
    '西北区': [106, 36],
    '华东区': [120, 31],
    '华中区': [113, 30],
    '华南区': [113, 23],
    '西南区': [104, 28],
  };

  // 计算大区汇总数据（直接使用第一个省份的数据，因为同一大区所有省份数据相同）
  const getRegionSummary = () => {
    const regionSummary: Record<string, { target: number; actual: number; rate: number }> = {};
    
    // 按大区分组，取每组的第一个记录（同大区省份数据相同）
    const regionMap: Record<string, ProvinceData> = {};
    currentData.forEach(d => {
      if (!regionMap[d.region]) {
        regionMap[d.region] = d;
      }
    });

    // 直接使用每大区的数据，不累加
    Object.entries(regionMap).forEach(([region, d]) => {
      regionSummary[region] = {
        target: d.target || 0,
        actual: d.actual || 0,
        rate: d.target > 0 ? (d.actual / d.target * 100) : 0
      };
    });

    return regionSummary;
  };

  const regionSummary = getRegionSummary();

  // 加载中国地图 GeoJSON
  useEffect(() => {
    if (mapRegistered) {
      setMapReady(true);
      return;
    }
    
    fetch('/china.json')
      .then(res => res.json())
      .then(geoJson => {
        chinaMapGeoJson = geoJson;
        echarts.registerMap('china', geoJson);
        mapRegistered = true;
        setMapReady(true);
      })
      .catch(err => {
        console.error('Failed to load China map GeoJSON:', err);
      });
  }, []);

  useEffect(() => {
    if (!chartRef.current || !mapReady) return;

    // 初始化图表
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }


    // 大区数据标签位置（地图四周，靠近对应区域但不遮挡）
    const regionLabelPositions: Record<string, [number, number]> = {
      '华北一区': [130, 58],  // 黑龙江上面（更远）
      '华北二区': [135, 40],  // 右侧偏上
      '西北区': [60, 40],     // 新疆左边（更远）
      '华东区': [135, 30],    // 右侧中间
      '华中区': [130, 20],    // 右侧偏下
      '华南区': [110, 12],    // 海南下面
      '西南区': [90, 18],     // 西藏下面
    };

    // 配置项
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const option: any = {
      backgroundColor: '#f8fafc',
      title: {
        text: `${MetricTypeLabels[activeTab]} - ${year}年${quarter ? `Q${quarter}` : '全年'}`,
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: 18,
          fontWeight: 'bold',
          color: '#1e293b',
        },
      },
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          if (params.componentType === 'geo') {
            const provinceName = params.name;
            const d = currentData.find(item => {
              const geoName = ECHARTS_PROVINCE_MAP[item.name] || item.name;
              return geoName === provinceName;
            });
            if (!d) return provinceName;
            return `
              <div style="padding: 8px; min-width: 180px;">
                <strong style="font-size: 14px;">${d.region}</strong><br/>
                <hr style="margin: 4px 0; border-color: #e2e8f0;"/>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">年份季度:</span>
                  <span style="font-weight: 500;">${year}年 ${quarter ? `Q${quarter}` : '全年'}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">目标:</span>
                  <span style="font-weight: 500;">${formatNumber(d.target)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">业绩:</span>
                  <span style="font-weight: 500;">${formatNumber(d.actual)}</span>
                </div>
              </div>
            `;
          }
          return '';
        },
      },
      geo: {
        map: 'china',
        roam: true,
        zoom: 1.0,
        center: [104, 32],
        label: {
          show: true,
          fontSize: 10,
          fontWeight: 'bold',
          color: '#ffffff',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 12,
            fontWeight: 'bold',
            color: '#ffffff',
          },
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.3)',
            borderWidth: 2,
            borderColor: '#1e293b',
          },
        },
        itemStyle: {
          borderColor: '#94a3b8',
          borderWidth: 1,
        },
        regions: currentData.map(d => {
          const baseColor = getRegionColor(d.region);
          return {
            name: ECHARTS_PROVINCE_MAP[d.name] || d.name,
            itemStyle: {
              areaColor: baseColor,
              borderColor: '#94a3b8',
              borderWidth: 1,
            },
            emphasis: {
              itemStyle: {
                areaColor: baseColor,
                shadowBlur: 15,
                shadowColor: 'rgba(0, 0, 0, 0.4)',
                borderWidth: 2,
                borderColor: '#1e293b',
              },
            },
          };
        }),
      },
      // 大区数据标签（地图外部，带引导线）
      series: [
        // 引导线
        {
          type: 'lines' as const,
          coordinateSystem: 'geo',
          zlevel: 1,
          effect: {
            show: false,
          },
          lineStyle: {
            color: '#ef4444',
            width: 1.5,
            opacity: 0.7,
          },
          data: Object.entries(regionSummary).map(([region]) => {
            const center = regionCenters[region] || [100, 30];
            const labelPos = regionLabelPositions[region] || [100, 30];
            return {
              coords: [center, labelPos],
            };
          }),
        },
        // 数据标签
        {
          type: 'scatter' as const,
          coordinateSystem: 'geo',
          data: Object.entries(regionSummary).map(([region, summary]) => {
            const pos = regionLabelPositions[region] || [100, 30];
            return {
              name: region,
              value: [...pos, summary.target, summary.actual, summary.rate],
              label: {
                show: true,
                formatter: () => `${region}\n目标: ${formatNumber(summary.target)}\n业绩: ${formatNumber(summary.actual)}\n达成率: ${summary.rate.toFixed(1)}%`,
                position: 'center',
                color: '#ef4444',
                fontSize: 11,
                fontWeight: 'bold',
                lineHeight: 15,
                backgroundColor: 'rgba(255,255,255,0.95)',
                padding: [6, 10],
                borderRadius: 6,
                borderColor: '#ef4444',
                borderWidth: 1,
              },
              symbol: 'circle',
              symbolSize: 0,
            };
          }),
        },
      ],
    };

    chartInstance.current.setOption(option);

    // 鼠标事件
    chartInstance.current.on('mouseover', (params: any) => {
      if (params.data?.data) {
        setHoverInfo(params.data.data);
      }
    });

    chartInstance.current.on('mouseout', () => {
      setHoverInfo(null);
    });

    // 响应式
    const handleResize = () => {
      chartInstance.current?.resize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [currentData, activeTab, year, quarter, mapReady]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>销售业绩地图</span>
          <span className="text-sm font-normal text-muted-foreground">
            {year}年 {quarter ? `Q${quarter}` : '全年'}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MetricType)}>
          <TabsList className="grid w-full grid-cols-3 mb-4">
            {metrics.map(metric => (
              <TabsTrigger key={metric} value={metric} className="text-xs sm:text-sm">
                {MetricTypeLabels[metric]}
              </TabsTrigger>
            ))}
          </TabsList>
          
          <TabsContent value={activeTab} className="mt-0">
            <div className="relative">
              <div ref={chartRef} style={{ width: '100%', height: 'calc(100vw * 0.6)', minHeight: '300px', maxHeight: '550px' }} />
              
              {/* 悬浮信息卡片 - 显示大区数据 */}
              {hoverInfo && (
                <div className="absolute top-2 right-2 sm:top-4 sm:right-4 bg-white/95 backdrop-blur-sm rounded-lg shadow-xl p-2 sm:p-4 z-10 border border-slate-200 w-32 sm:w-auto sm:max-w-xs">
                  <h4 className="font-bold text-sm sm:text-lg mb-1 sm:mb-2 text-slate-800">{hoverInfo.region}</h4>
                  <div className="text-xs text-slate-500 mb-1 sm:mb-2">
                    {year}年 {quarter ? `Q${quarter}` : '全年'}
                  </div>
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">目标:</span>
                      <span className="font-medium">{formatNumber(hoverInfo.target)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">业绩:</span>
                      <span className="font-medium text-blue-600">{formatNumber(hoverInfo.actual)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* 大区颜色图例 */}
            <div className="mt-4 flex flex-wrap justify-center gap-4">
              {Object.entries(REGION_COLORS).map(([region, color]) => (
                <div key={region} className="flex items-center gap-2">
                  <div 
                    className="w-4 h-4 rounded" 
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-sm text-slate-600">{region}</span>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

// 单个地图组件
export function SingleChinaMap({ 
  data, 
  title, 
  year,
  quarter,
  height = 400 
}: { 
  data: ProvinceData[]; 
  title: string;
  year: number;
  quarter: number;
  height?: number;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // 加载中国地图
  useEffect(() => {
    if (mapRegistered) {
      setMapReady(true);
      return;
    }
    fetch('/china.json')
      .then(res => res.json())
      .then(geoJson => {
        echarts.registerMap('china', geoJson);
        mapRegistered = true;
        setMapReady(true);
      })
      .catch(err => console.error('Failed to load China map:', err));
  }, []);

  useEffect(() => {
    if (!chartRef.current || !mapReady) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const provinceCenters: Record<string, [number, number]> = {
      '北京': [116.46, 39.92], '天津': [117.2, 39.13], '河北': [114.48, 38.03],
      '山西': [112.53, 37.87], '内蒙古': [111.65, 40.82], '辽宁': [123.38, 41.8],
      '吉林': [126.57, 43.87], '黑龙江': [126.63, 45.75], '上海': [121.48, 31.22],
      '江苏': [118.78, 32.04], '浙江': [120.19, 30.26], '安徽': [117.27, 31.86],
      '福建': [119.3, 26.08], '江西': [115.89, 28.68], '山东': [117.0, 36.65],
      '河南': [113.65, 34.76], '湖北': [114.31, 30.52], '湖南': [112.98, 28.12],
      '广东': [113.23, 23.16], '广西': [108.33, 22.84], '海南': [110.35, 20.02],
      '重庆': [106.54, 29.59], '四川': [104.06, 30.67], '贵州': [106.71, 26.57],
      '云南': [102.73, 25.04], '西藏': [91.11, 29.97], '陕西': [108.95, 34.27],
      '甘肃': [103.73, 36.03], '青海': [101.74, 36.56], '宁夏': [106.27, 38.47],
      '新疆': [87.68, 43.77],
    };

    const option: echarts.EChartsOption = {
      backgroundColor: '#f8fafc',
      title: { text: title, left: 'center', top: 10 },
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          const d = data.find(item => item.name === params.name);
          if (!d) return params.name;
          return `<strong>${d.name}</strong><br/>业绩: ${formatNumber(d.actual)}<br/>达成率: ${formatRate(d.rate)}`;
        },
      },
      geo: {
        map: 'china',
        roam: true,
        zoom: 1.2,
        center: [104, 36],
        label: { show: true, fontSize: 9, fontWeight: 'bold', color: '#1e293b' },
        itemStyle: { borderColor: '#94a3b8', borderWidth: 1 },
        emphasis: { 
          label: { show: true, fontSize: 11, fontWeight: 'bold', color: '#0f172a' },
          itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.3)', borderWidth: 2, borderColor: '#1e293b' }
        },
        regions: data.map(d => {
          const baseColor = getRegionColor(d.region);
          return {
            name: ECHARTS_PROVINCE_MAP[d.name] || d.name,
            itemStyle: {
              areaColor: baseColor,
              borderColor: '#94a3b8',
              borderWidth: 1,
            },
            emphasis: {
              itemStyle: {
                areaColor: baseColor,
                shadowBlur: 15,
                shadowColor: 'rgba(0, 0, 0, 0.4)',
                borderWidth: 2,
                borderColor: '#1e293b',
              },
            },
          };
        }),
      },
    };

    chartInstance.current.setOption(option);

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [data, title, mapReady]);

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <div ref={chartRef} style={{ width: '100%', height: `${height}px` }} />
        {/* 大区颜色图例 */}
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          {Object.entries(REGION_COLORS).map(([region, color]) => (
            <div key={region} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded" 
                style={{ backgroundColor: color }}
              />
              <span className="text-sm text-slate-600">{region}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
