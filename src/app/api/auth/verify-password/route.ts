import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { password, type } = body;

    // 从服务端环境变量读取密码（不带 NEXT_PUBLIC_ 前缀）
    let correctPassword: string;
    
    if (type === 'modify') {
      // 数据库页密码
      correctPassword = process.env.DB_MODIFY_PW || process.env.NEXT_PUBLIC_DB_MODIFY_PW || '';
    } else {
      // 数据维护页密码
      correctPassword = process.env.DB_VISIT_PW || process.env.NEXT_PUBLIC_DB_VISIT_PW || '';
    }

    const isValid = password === correctPassword && correctPassword !== '';

    return NextResponse.json({
      success: true,
      valid: isValid,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      valid: false,
      error: '验证失败',
    }, { status: 500 });
  }
}
