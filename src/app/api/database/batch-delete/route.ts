import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

export async function POST(request: NextRequest) {
  const supabase = getClient();
  try {
    const { ids } = await request.json();

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: '请提供要删除的记录ID' }, { status: 400 });
    }

    // 批量删除
    const { error, count } = await supabase
      .from('sales_data')
      .delete()
      .in('id', ids);

    if (error) {
      console.error('批量删除错误:', error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `成功删除 ${count || ids.length} 条记录`,
      deletedCount: count || ids.length
    });
  } catch (error) {
    console.error('批量删除API错误:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : '未知错误' 
    }, { status: 500 });
  }
}
