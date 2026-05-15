/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

export async function GET(request: NextRequest) {
  const client = getClient();
  try {
    // 获取各字段的唯一值列表
    const [yearsRes, quartersRes, metricsRes, zonesRes, regionsRes, positionsRes, namesRes, dimTypesRes] = await Promise.all([
      client.from('sales_data').select('year').order('year', { ascending: false }),
      client.from('sales_data').select('quarter').order('quarter'),
      client.from('sales_data').select('metric_name').order('metric_name'),
      client.from('sales_data').select('china_zone').order('china_zone'),
      client.from('sales_data').select('region').order('region'),
      client.from('sales_data').select('position_type').order('position_type'),
      client.from('sales_data').select('person_name').order('person_name'),
      client.from('sales_data').select('dimension_type').order('dimension_type')
    ]);

    // 提取唯一值
    const getUniqueValues = (data: any[], field: string) => {
      const values = data?.map(d => d[field]).filter(v => v !== null && v !== undefined && v !== '') || [];
      return [...new Set(values)];
    };

    return NextResponse.json({
      success: true,
      data: {
        years: getUniqueValues(yearsRes.data || [], 'year'),
        quarters: getUniqueValues(quartersRes.data || [], 'quarter'),
        metric_names: getUniqueValues(metricsRes.data || [], 'metric_name'),
        china_zones: getUniqueValues(zonesRes.data || [], 'china_zone'),
        regions: getUniqueValues(regionsRes.data || [], 'region'),
        position_types: getUniqueValues(positionsRes.data || [], 'position_type'),
        person_names: getUniqueValues(namesRes.data || [], 'person_name'),
        dimension_types: getUniqueValues(dimTypesRes.data || [], 'dimension_type')
      }
    });
  } catch (error) {
    console.error('获取筛选选项失败:', error);
    return NextResponse.json({ success: false, error: '获取筛选选项失败' }, { status: 500 });
  }
}
