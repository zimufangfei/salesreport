import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const { data } = body;

    if (!data || !Array.isArray(data)) {
      return NextResponse.json({ error: '无效的数据格式' }, { status: 400 });
    }

    // 批量插入数据
    const { data: result, error } = await supabase
      .from('sales_data')
      .insert(data);

    if (error) {
      console.error('批量插入错误:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, count: data.length });

  } catch (error) {
    console.error('批量导入错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
