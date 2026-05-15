import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

// KPI名称到指标类型的映射
const getMetricType = (metricName: string): string => {
  const name = metricName.toLowerCase();
  if (name.includes('植入') || name.includes('医院')) {
    return 'hospital_implant';
  }
  if (name.includes('渠道') || name.includes('销售')) {
    return 'channel_sales';
  }
  if (name.includes('新医院') || name.includes('开发')) {
    return 'new_hospital';
  }
  return 'other';
};

// 区域到南北中国区的映射
const getChinaZone = (region: string): string | null => {
  const southRegions = ['华东区', '华中区', '华南区', '西南区'];
  const northRegions = ['华北一区', '华北二区', '西北区'];
  
  if (southRegions.includes(region)) return '南中国区';
  if (northRegions.includes(region)) return '北中国区';
  if (region === '南中国区' || region === '北中国区') return region;
  return null;
};

// 根据职位类别判断维度类型
const getDimensionType = (positionType: string): string => {
  if (!positionType) return 'person';
  if (positionType.includes('南北中国区') || positionType.includes('中国区负责人')) {
    return 'china_zone';
  } else if (positionType === '大区经理') {
    return 'region';
  } else if (positionType === '省区经理') {
    return 'province';
  } else {
    return 'person';
  }
};

// 获取维度名称
const getDimensionName = (positionType: string, region: string, personName: string, chinaZone: string): string => {
  if (!positionType) return personName || '';
  if (positionType.includes('南北中国区') || positionType.includes('中国区负责人')) {
    return chinaZone || '';
  } else if (positionType === '大区经理') {
    return region || '';
  } else {
    return personName || '';
  }
};

export async function POST(request: NextRequest) {
  const supabase = getClient();
  try {
    const body = await request.json();
    const { records } = body;

    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json({
        success: false,
        error: '没有提供插入数据',
      }, { status: 400 });
    }

    // 转换记录格式
    const formattedRecords = records.map(record => {
      const region = record.region || null;
      const positionType = record.position_type || null;
      const personName = record.person_name || null;
      let chinaZone = record.china_zone || null;
      
      // 设置南北中国区
      if (!chinaZone && region) {
        chinaZone = getChinaZone(region);
      }
      
      // 设置维度类型和维度名称
      const dimensionType = record.dimension_type || getDimensionType(positionType);
      const dimensionName = record.dimension_name || getDimensionName(positionType, region || '', personName || '', chinaZone || '');
      
      const formatted: Record<string, string | number | null> = {
        year: Number(record.year) || new Date().getFullYear(),
        quarter: record.quarter || 'Q1',
        metric_type: record.metric_type || getMetricType(record.metric_name || ''),
        metric_name: record.metric_name || '',
        region: region,
        position_type: positionType,
        person_name: personName,
        target_value: Number(record.target_value) || 0,
        actual_value: Number(record.actual_value) || 0,
        unit: record.unit || '个',
        dimension_type: dimensionType,
        dimension_name: dimensionName,
        china_zone: chinaZone,
      };

      return formatted;
    });

    const { data, error } = await supabase
      .from('sales_data')
      .insert(formattedRecords)
      .select();

    if (error) {
      console.error('批量插入错误:', error);
      return NextResponse.json({
        success: false,
        error: error.message,
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `成功插入 ${data?.length || 0} 条记录`,
      insertedCount: data?.length || 0,
      data,
    });
  } catch (error: unknown) {
    console.error('批量插入错误:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '批量插入失败',
    }, { status: 500 });
  }
}
