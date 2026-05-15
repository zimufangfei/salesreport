import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

// 获取可用年份列表
export async function HEAD() {
  const client = getClient();
  try {
    const { data, error } = await client
      .from('sales_data')
      .select('year')
      .order('year', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const years = [...new Set(data?.map(d => d.year) || [])];
    return NextResponse.json({ years });
  } catch (error) {
    console.error('获取年份错误:', error);
    return NextResponse.json({ years: [] });
  }
}

export async function GET(request: NextRequest) {
  const client = getClient();
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const quarter = searchParams.get('quarter');
    const metricType = searchParams.get('metric_type');
    const dimensionType = searchParams.get('dimension_type');

    let query = client
      .from('sales_data')
      .select('*')
      .order('year', { ascending: false })
      .order('quarter', { ascending: false })
      .order('dimension_type')
      .order('dimension_name');

    if (year) {
      query = query.eq('year', Number(year));
    }
    if (quarter) {
      query = query.eq('quarter', quarter);
    }
    if (metricType) {
      query = query.eq('metric_type', metricType);
    }
    if (dimensionType) {
      query = query.eq('dimension_type', dimensionType);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('查询错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
