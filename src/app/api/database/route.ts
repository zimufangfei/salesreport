import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

const client = getSupabaseClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '50');
    const sortBy = searchParams.get('sortBy') || 'year';
    const sortOrder = searchParams.get('sortOrder') || 'desc';
    
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    
    // 获取总数
    const { count, error: countError } = await client
      .from('sales_data')
      .select('*', { count: 'exact', head: true });
    
    if (countError) {
      return NextResponse.json({ success: false, error: countError.message }, { status: 500 });
    }
    
    // 获取数据
    const { data, error } = await client
      .from('sales_data')
      .select('*')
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
