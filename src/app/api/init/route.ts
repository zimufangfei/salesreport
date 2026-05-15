import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

export async function GET() {
  const client = getClient();
  try {
    // 检查区域表是否已初始化
    const { data: existingRegions } = await client
      .from('regions')
      .select('id')
      .limit(1);

    if (existingRegions && existingRegions.length > 0) {
      return NextResponse.json({ 
        success: true, 
        message: '数据已初始化',
        initialized: true 
      });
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

    if (zoneError) {
      console.error('插入南北中国区失败:', zoneError);
      return NextResponse.json({ error: zoneError.message }, { status: 500 });
    }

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

    if (regionError) {
      console.error('插入大区失败:', regionError);
      return NextResponse.json({ error: regionError.message }, { status: 500 });
    }

    // 省份数据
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

    let provinceCount = 0;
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

      if (!provinceError) {
        provinceCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: '初始化完成',
      regions: insertedRegions?.length || 0,
      provinces: provinceCount,
    });
  } catch (error) {
    console.error('初始化错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
