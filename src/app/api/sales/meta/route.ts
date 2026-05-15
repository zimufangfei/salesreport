import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

// 获取元数据（年份、指标类型等）
export async function GET() {
  const client = getClient();
  try {
    const { data, error } = await client
      .from('sales_data')
      .select('year, metric_type, dimension_type, china_zone')
      .order('year', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 提取唯一值
    const years = [...new Set(data?.map(d => d.year) || [])].sort((a, b) => b - a);
    const metricTypes = [...new Set(data?.map(d => d.metric_type).filter(Boolean) || [])];
    const dimensionTypes = [...new Set(data?.map(d => d.dimension_type).filter(Boolean) || [])];
    const chinaZones = [...new Set(data?.map(d => d.china_zone).filter(Boolean) || [])];

    return NextResponse.json({ 
      years,
      metricTypes,
      dimensionTypes,
      chinaZones,
      totalRecords: data?.length || 0
    });
  } catch (error) {
    console.error('获取元数据错误:', error);
    return NextResponse.json({ years: [], metricTypes: [], dimensionTypes: [], chinaZones: [], totalRecords: 0 });
  }
}
