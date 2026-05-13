'use client';

import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MetricTypeLabels, type MetricType, formatNumber, formatRate } from '@/types/sales';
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
  quarter: number;
}

export default function ChinaMaps({ data, year, quarter }: ChinaMapsProps) {
  const [activeTab, setActiveTab] = useState<MetricType>('hospital_implant');
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const [hoverInfo, setHoverInfo] = useState<ProvinceData | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const metrics: MetricType[] = ['hospital_implant', 'channel_sales', 'new_hospital'];
  const currentData = data[activeTab];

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

    // 准备散点数据（省份中心点）
    const provinceCenters: Record<string, [number, number]> = {
      '北京': [116.46, 39.92],
      '天津': [117.2, 39.13],
      '河北': [114.48, 38.03],
      '山西': [112.53, 37.87],
      '内蒙古': [111.65, 40.82],
      '辽宁': [123.38, 41.8],
      '吉林': [126.57, 43.87],
      '黑龙江': [126.63, 45.75],
      '上海': [121.48, 31.22],
      '江苏': [118.78, 32.04],
      '浙江': [120.19, 30.26],
      '安徽': [117.27, 31.86],
      '福建': [119.3, 26.08],
      '江西': [115.89, 28.68],
      '山东': [117.0, 36.65],
      '河南': [113.65, 34.76],
      '湖北': [114.31, 30.52],
      '湖南': [112.98, 28.12],
      '广东': [113.23, 23.16],
      '广西': [108.33, 22.84],
      '海南': [110.35, 20.02],
      '重庆': [106.54, 29.59],
      '四川': [104.06, 30.67],
      '贵州': [106.71, 26.57],
      '云南': [102.73, 25.04],
      '西藏': [91.11, 29.97],
      '陕西': [108.95, 34.27],
      '甘肃': [103.73, 36.03],
      '青海': [101.74, 36.56],
      '宁夏': [106.27, 38.47],
      '新疆': [87.68, 43.77],
    };

    // 散点数据
    const scatterData = currentData
      .filter(d => provinceCenters[d.name])
      .map(d => ({
        name: d.name,
        value: [...provinceCenters[d.name], d.actual],
        itemStyle: {
          color: d.rate >= 1 ? '#22c55e' : d.rate >= 0.8 ? '#eab308' : '#ef4444',
        },
        data: d,
      }));

    // 配置项
    const option: echarts.EChartsOption = {
      backgroundColor: '#f8fafc',
      title: {
        text: `${MetricTypeLabels[activeTab]} - ${year}年Q${quarter}`,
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
          if (params.seriesType === 'scatter') {
            const d = params.data?.data;
            if (!d) return '';
            return `
              <div style="padding: 8px; min-width: 180px;">
                <strong style="font-size: 14px;">${d.name}</strong><br/>
                <hr style="margin: 4px 0; border-color: #e2e8f0;"/>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">大区:</span>
                  <span style="font-weight: 500;">${d.region}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">南北区:</span>
                  <span style="font-weight: 500;">${d.chinaZone}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">目标:</span>
                  <span style="font-weight: 500;">${formatNumber(d.target)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">业绩:</span>
                  <span style="font-weight: 500;">${formatNumber(d.actual)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 2px 0;">
                  <span style="color: #64748b;">达成率:</span>
                  <span style="font-weight: 600; color: ${d.rate >= 1 ? '#16a34a' : d.rate >= 0.8 ? '#ca8a04' : '#dc2626'};">
                    ${formatRate(d.rate)}
                  </span>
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
        zoom: 1.2,
        center: [104, 36],
        label: {
          show: true,
          fontSize: 10,
          color: '#475569',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 12,
            fontWeight: 'bold',
            color: '#1e293b',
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
      series: [
        {
          name: '业绩',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbolSize: (val: number[]) => Math.min(Math.sqrt(val[2]) / 2 + 8, 30),
          data: scatterData,
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.3)',
            },
          },
        },
      ],
      visualMap: {
        show: true,
        min: 0,
        max: Math.max(...currentData.map(d => d.actual), 100),
        left: 20,
        bottom: 20,
        text: ['高', '低'],
        calculable: true,
        seriesIndex: 0,
        inRange: {
          color: ['#fef3c7', '#fde68a', '#fcd34d', '#fbbf24', '#f59e0b'],
        },
        textStyle: {
          color: '#475569',
        },
      },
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
            {year}年 Q{quarter}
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
              <div ref={chartRef} style={{ width: '100%', height: '550px' }} />
              
              {/* 悬浮信息卡片 */}
              {hoverInfo && (
                <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm rounded-lg shadow-xl p-4 z-10 border border-slate-200 max-w-xs">
                  <h4 className="font-bold text-lg mb-2 text-slate-800">{hoverInfo.name}</h4>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">大区:</span>
                      <span className="font-medium">{hoverInfo.region}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">南北区:</span>
                      <span className="font-medium">{hoverInfo.chinaZone}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">目标:</span>
                      <span className="font-medium">{formatNumber(hoverInfo.target)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">业绩:</span>
                      <span className="font-medium">{formatNumber(hoverInfo.actual)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">达成率:</span>
                      <span className={`font-bold ${
                        hoverInfo.rate >= 1 ? 'text-green-600' : 
                        hoverInfo.rate >= 0.8 ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {formatRate(hoverInfo.rate)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              
              {/* 图例 - 大区颜色 */}
              <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg shadow-lg p-3 z-10 border border-slate-200">
                <div className="text-xs font-medium text-slate-600 mb-2">大区图例</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {Object.entries(REGION_COLORS).map(([region, color]) => (
                    <div key={region} className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: color }}></div>
                      <span className="text-slate-700">{region}</span>
                    </div>
                  ))}
                </div>
              </div>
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

    const scatterData = data
      .filter(d => provinceCenters[d.name])
      .map(d => ({
        name: d.name,
        value: [...provinceCenters[d.name], d.actual],
        itemStyle: { color: d.rate >= 1 ? '#22c55e' : d.rate >= 0.8 ? '#eab308' : '#ef4444' },
      }));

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
        label: { show: true, fontSize: 9 },
        itemStyle: { borderColor: '#94a3b8', borderWidth: 1 },
        emphasis: { 
          label: { show: true, fontSize: 11, fontWeight: 'bold' },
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
      series: [{
        type: 'scatter',
        coordinateSystem: 'geo',
        symbolSize: (val: number[]) => Math.min(Math.sqrt(val[2]) / 3 + 6, 25),
        data: scatterData,
      }],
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
      </CardContent>
    </Card>
  );
}
