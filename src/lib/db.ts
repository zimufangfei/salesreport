// 数据库访问层

import { getSupabaseClient } from '@/storage/database/supabase-client';
import type { MetricType, DimensionType, Quarter } from '@/types/sales';

const client = getSupabaseClient();

// ==================== 区域管理 ====================

export async function getRegions() {
  const { data, error } = await client
    .from('regions')
    .select('*')
    .order('id');
  
  if (error) throw new Error(`获取区域失败: ${error.message}`);
  return data;
}

export async function getChinaZones() {
  const { data, error } = await client
    .from('regions')
    .select('*')
    .eq('type', 'china_zone')
    .order('id');
  
  if (error) throw new Error(`获取南北中国区失败: ${error.message}`);
  return data;
}

export async function getRegionsByParent(parentId: number) {
  const { data, error } = await client
    .from('regions')
    .select('*')
    .eq('parent_id', parentId)
    .order('id');
  
  if (error) throw new Error(`获取大区失败: ${error.message}`);
  return data;
}

// ==================== 省份映射 ====================

export async function getProvinceMappings() {
  const { data, error } = await client
    .from('province_mappings')
    .select('*, regions(name, leader_name)')
    .order('province_name');
  
  if (error) throw new Error(`获取省份映射失败: ${error.message}`);
  return data;
}

export async function getProvinceByRegion(regionId: number) {
  const { data, error } = await client
    .from('province_mappings')
    .select('*')
    .eq('region_id', regionId)
    .order('province_name');
  
  if (error) throw new Error(`获取省份数据失败: ${error.message}`);
  return data;
}

// ==================== 销售人员 ====================

export async function getSalesPeople() {
  const { data, error } = await client
    .from('sales_people')
    .select('*')
    .eq('is_active', true)
    .order('name');
  
  if (error) throw new Error(`获取销售人员失败: ${error.message}`);
  return data;
}

// ==================== 销售数据 ====================

export interface SalesDataFilter {
  year: number;
  quarter?: Quarter;
  metricType?: MetricType;
  dimensionType?: DimensionType;
  dimensionId?: number;
}

export async function getSalesData(filter: SalesDataFilter) {
  let query = client
    .from('sales_data')
    .select('*')
    .eq('year', filter.year)
    .order('dimension_type')
    .order('dimension_name');

  if (filter.quarter) {
    query = query.eq('quarter', filter.quarter);
  }
  if (filter.metricType) {
    query = query.eq('metric_type', filter.metricType);
  }
  if (filter.dimensionType) {
    query = query.eq('dimension_type', filter.dimensionType);
  }
  if (filter.dimensionId !== undefined) {
    query = query.eq('dimension_id', filter.dimensionId);
  }

  const { data, error } = await query;
  if (error) throw new Error(`获取销售数据失败: ${error.message}`);
  return data;
}

// 获取年度累计数据
export async function getYTDSalesData(
  year: number,
  upToQuarter: Quarter,
  metricType?: MetricType,
  dimensionType?: DimensionType
) {
  let query = client
    .from('sales_data')
    .select('*')
    .eq('year', year)
    .lte('quarter', upToQuarter);

  if (metricType) {
    query = query.eq('metric_type', metricType);
  }
  if (dimensionType) {
    query = query.eq('dimension_type', dimensionType);
  }

  const { data, error } = await query;
  if (error) throw new Error(`获取年度累计数据失败: ${error.message}`);
  return data;
}

// 获取同比数据
export async function getYoYData(
  year: number,
  quarter: Quarter,
  metricType: MetricType,
  dimensionType: DimensionType
) {
  const lastYear = year - 1;
  const { data, error } = await client
    .from('sales_data')
    .select('*')
    .eq('year', lastYear)
    .eq('quarter', quarter)
    .eq('metric_type', metricType)
    .eq('dimension_type', dimensionType);

  if (error) throw new Error(`获取同比数据失败: ${error.message}`);
  return data;
}

// 获取环比数据
export async function getQoQData(
  year: number,
  quarter: Quarter,
  metricType: MetricType,
  dimensionType: DimensionType
) {
  const quarterOrder: Quarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];
  const currentIndex = quarterOrder.indexOf(quarter);
  let prevQuarter: Quarter;
  let prevYear = year;
  
  if (currentIndex === 0) {
    prevQuarter = 'Q4';
    prevYear = year - 1;
  } else {
    prevQuarter = quarterOrder[currentIndex - 1];
  }

  const { data, error } = await client
    .from('sales_data')
    .select('*')
    .eq('year', prevYear)
    .eq('quarter', prevQuarter)
    .eq('metric_type', metricType)
    .eq('dimension_type', dimensionType);

  if (error) throw new Error(`获取环比数据失败: ${error.message}`);
  return data;
}

// ==================== 数据写入 ====================

export interface SalesDataInput {
  year: number;
  quarter: Quarter;
  month?: number;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_id?: number;
  dimension_name: string;
  target_value: number;
  actual_value: number;
}

export async function upsertSalesData(records: SalesDataInput[]) {
  // 检查是否已存在相同数据
  for (const record of records) {
    const { data: existing, error: queryError } = await client
      .from('sales_data')
      .select('*')
      .eq('year', record.year)
      .eq('quarter', record.quarter)
      .eq('metric_type', record.metric_type)
      .eq('dimension_type', record.dimension_type)
      .eq('dimension_name', record.dimension_name)
      .maybeSingle();

    if (queryError) throw new Error(`查询现有数据失败: ${queryError.message}`);

    if (existing) {
      // 检查数据是否相同
      const targetSame = Number(existing.target_value) === record.target_value;
      const actualSame = Number(existing.actual_value) === record.actual_value;
      
      if (!targetSame || !actualSame) {
        // 数据不同，更新
        const { error: updateError } = await client
          .from('sales_data')
          .update({
            target_value: record.target_value,
            actual_value: record.actual_value,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
        
        if (updateError) throw new Error(`更新数据失败: ${updateError.message}`);
      }
    } else {
      // 数据不存在，插入
      const { error: insertError } = await client
        .from('sales_data')
        .insert(record);
      
      if (insertError) throw new Error(`插入数据失败: ${insertError.message}`);
    }
  }
  
  return { success: true, count: records.length };
}

// 批量插入（不检查）
export async function batchInsertSalesData(records: SalesDataInput[]) {
  const { error } = await client
    .from('sales_data')
    .insert(records);
  
  if (error) throw new Error(`批量插入失败: ${error.message}`);
  return { success: true, count: records.length };
}

// ==================== 初始化数据 ====================

export async function initializeRegions() {
  // 检查是否已初始化
  const { data: existing } = await client.from('regions').select('id').limit(1);
  if (existing && existing.length > 0) {
    return { success: true, message: '数据已存在，跳过初始化' };
  }

  // 插入南北中国区
  const chinaZones = [
    { name: '北中国区', type: 'china_zone', parent_id: null, leader_name: '陈璀' },
    { name: '南中国区', type: 'china_zone', parent_id: null, leader_name: '刘伟' },
  ];

  const { data: insertedZones, error: zoneError } = await client
    .from('regions')
    .insert(chinaZones)
    .select();
  
  if (zoneError) throw new Error(`插入南北中国区失败: ${zoneError.message}`);

  // 查找南北中国区 ID
  const northZoneId = insertedZones?.find(z => z.name === '北中国区')?.id;
  const southZoneId = insertedZones?.find(z => z.name === '南中国区')?.id;

  // 插入大区
  const regions = [
    { name: '华北一区', type: 'region', parent_id: northZoneId, leader_name: '黄雷' },
    { name: '华北二区', type: 'region', parent_id: northZoneId, leader_name: '陈璀' },
    { name: '西北区', type: 'region', parent_id: northZoneId, leader_name: '张豪' },
    { name: '华东区', type: 'region', parent_id: southZoneId, leader_name: '赵菡' },
    { name: '华中区', type: 'region', parent_id: southZoneId, leader_name: '叶曦曦' },
    { name: '华南区', type: 'region', parent_id: southZoneId, leader_name: '丘晓林' },
    { name: '西南区', type: 'region', parent_id: southZoneId, leader_name: '刘伟' },
  ];

  const { data: insertedRegions, error: regionError } = await client
    .from('regions')
    .insert(regions)
    .select();
  
  if (regionError) throw new Error(`插入大区失败: ${regionError.message}`);

  // 省份映射数据
  const provinceData = [
    { province_name: '北京', region_name: '华北一区', province_manager: '田甜、陈玥岑' },
    { province_name: '天津', region_name: '华北一区', province_manager: '陈玥岑' },
    { province_name: '河北', region_name: '华北一区', province_manager: '李季' },
    { province_name: '辽宁', region_name: '华北一区', province_manager: '韩雪' },
    { province_name: '吉林', region_name: '华北一区', province_manager: '韩雪' },
    { province_name: '黑龙江', region_name: '华北一区', province_manager: '韩雪' },
    { province_name: '山东', region_name: '华北二区', province_manager: '邱仲凯、于金旭' },
    { province_name: '河南', region_name: '华北二区', province_manager: '艾清华、柳帅、朱佳亮' },
    { province_name: '山西', region_name: '华北二区', province_manager: '艾清华' },
    { province_name: '内蒙', region_name: '华北二区', province_manager: '艾清华' },
    { province_name: '甘肃', region_name: '西北区', province_manager: '吴雪洁' },
    { province_name: '宁夏', region_name: '西北区', province_manager: '吴雪洁' },
    { province_name: '青海', region_name: '西北区', province_manager: '吴雪洁' },
    { province_name: '新疆', region_name: '西北区', province_manager: '张豪' },
    { province_name: '陕西', region_name: '西北区', province_manager: '马鑫、李富刚' },
    { province_name: '上海', region_name: '华东区', province_manager: '汤泓' },
    { province_name: '安徽', region_name: '华东区', province_manager: '赵菡' },
    { province_name: '江苏', region_name: '华东区', province_manager: '汤泓' },
    { province_name: '浙江', region_name: '华东区', province_manager: '赵菡' },
    { province_name: '湖南', region_name: '华中区', province_manager: '肖宇豪' },
    { province_name: '湖北', region_name: '华中区', province_manager: '叶曦曦、项东洋' },
    { province_name: '江西', region_name: '华中区', province_manager: '肖宇豪、彭立新' },
    { province_name: '广东', region_name: '华南区', province_manager: '丘晓林' },
    { province_name: '广西', region_name: '华南区', province_manager: '罗登聪' },
    { province_name: '福建', region_name: '华南区', province_manager: '丘晓林' },
    { province_name: '海南', region_name: '华南区', province_manager: '丘晓林' },
    { province_name: '四川', region_name: '西南区', province_manager: '范济舟' },
    { province_name: '云南', region_name: '西南区', province_manager: '范济舟、赵雪晶' },
    { province_name: '西藏', region_name: '西南区', province_manager: '范济舟' },
    { province_name: '贵州', region_name: '西南区', province_manager: '刘伟' },
    { province_name: '重庆', region_name: '西南区', province_manager: '刘伟' },
  ];

  // 插入省份映射
  for (const province of provinceData) {
    const region = insertedRegions?.find(r => r.name === province.region_name);
    if (!region) continue;

    const { error: provinceError } = await client
      .from('province_mappings')
      .insert({
        province_name: province.province_name,
        region_id: region.id,
        province_manager: province.province_manager,
      });
    
    if (provinceError) {
      console.error(`插入省份 ${province.province_name} 失败:`, provinceError);
    }
  }

  return { success: true, message: '初始化完成' };
}

// ==================== 统计分析 ====================

// 汇总中国区数据
export async function aggregateChinaData(
  year: number,
  quarter: Quarter,
  metricType: MetricType
) {
  const { data, error } = await client
    .from('sales_data')
    .select('*')
    .eq('year', year)
    .eq('quarter', quarter)
    .eq('metric_type', metricType)
    .in('dimension_type', ['china_zone', 'region', 'province', 'person']);

  if (error) throw new Error(`获取数据失败: ${error.message}`);

  // 按南北中国区汇总
  const northData = data?.filter(d => 
    d.dimension_name === '北中国区' || 
    ['华北一区', '华北二区', '西北区'].includes(d.dimension_name)
  ) || [];
  
  const southData = data?.filter(d => 
    d.dimension_name === '南中国区' || 
    ['华东区', '华中区', '华南区', '西南区'].includes(d.dimension_name)
  ) || [];

  const sumValues = (records: typeof data) => {
    if (!records || records.length === 0) return { target: 0, actual: 0 };
    return {
      target: records.reduce((sum, r) => sum + Number(r.target_value), 0),
      actual: records.reduce((sum, r) => sum + Number(r.actual_value), 0),
    };
  };

  return {
    north: sumValues(northData),
    south: sumValues(southData),
    total: sumValues(data),
  };
}

// 获取排名数据
export async function getRankingData(
  year: number,
  quarter: Quarter,
  metricType: MetricType,
  dimensionType: DimensionType,
  sortBy: 'achievement' | 'actual' = 'achievement'
) {
  const { data, error } = await client
    .from('sales_data')
    .select('*')
    .eq('year', year)
    .eq('quarter', quarter)
    .eq('metric_type', metricType)
    .eq('dimension_type', dimensionType);

  if (error) throw new Error(`获取排名数据失败: ${error.message}`);

  if (!data || data.length === 0) return [];

  // 计算达成率并排序
  const ranked = data.map((item, index) => ({
    rank: 0,
    dimension_name: item.dimension_name,
    dimension_type: item.dimension_type as DimensionType,
    target_value: Number(item.target_value),
    actual_value: Number(item.actual_value),
    achievement_rate: Number(item.target_value) > 0 
      ? Number(item.actual_value) / Number(item.target_value) 
      : 0,
    gap: Number(item.actual_value) - Number(item.target_value),
  }));

  // 排序
  ranked.sort((a, b) => {
    if (sortBy === 'achievement') {
      return b.achievement_rate - a.achievement_rate;
    }
    return b.actual_value - a.actual_value;
  });

  // 设置排名
  ranked.forEach((item, index) => {
    item.rank = index + 1;
  });

  return ranked;
}
