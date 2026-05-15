import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

export async function GET(request: NextRequest) {
  const client = getClient();
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '50');
    const sortBy = searchParams.get('sortBy') || 'year';
    const sortOrder = searchParams.get('sortOrder') || 'desc';
    
    // 筛选参数
    const year = searchParams.get('year');
    const quarter = searchParams.get('quarter');
    const metric_name = searchParams.get('metric_name');
    const china_zone = searchParams.get('china_zone');
    const region = searchParams.get('region');
    const position_type = searchParams.get('position_type');
    const person_name = searchParams.get('person_name');
    const dimension_type = searchParams.get('dimension_type');
    
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    
    // 构建查询
    let query = client.from('sales_data').select('*', { count: 'exact' });
    
    // 添加筛选条件
    if (year) query = query.eq('year', parseInt(year));
    if (quarter) query = query.eq('quarter', parseInt(quarter));
    if (metric_name) query = query.eq('metric_name', metric_name);
    if (china_zone) query = query.eq('china_zone', china_zone);
    if (region) query = query.eq('region', region);
    if (position_type) query = query.eq('position_type', position_type);
    if (person_name) query = query.eq('person_name', person_name);
    if (dimension_type) query = query.eq('dimension_type', dimension_type);
    
    // 获取数据
    const { data, error, count } = await query
      .order(sortBy, { ascending: sortOrder === 'asc' })
      .range(from, to);
    
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      data, 
      total: count 
    });
  } catch (error) {
    console.error('Database API error:', error);
    return NextResponse.json({ 
      success: false, 
      error: '服务器错误' 
    }, { status: 500 });
  }
}
