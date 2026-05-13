#!/usr/bin/env python3
import json

# 读取数据
with open('/tmp/new_sales_data.json', 'r', encoding='utf-8') as f:
    records = json.load(f)

def escape_sql_value(val):
    if val is None:
        return 'NULL'
    if isinstance(val, str):
        return f"'{val.replace(chr(39), chr(39)+chr(39))}'"
    if isinstance(val, (int, float)):
        return str(val)
    return 'NULL'

# 跳过前12条（已插入）
remaining = records[12:]

# 生成批次 SQL，每批50条
batch_size = 50
for batch_num in range(0, len(remaining), batch_size):
    batch = remaining[batch_num:batch_num+batch_size]
    
    values_list = []
    for r in batch:
        values = [
            escape_sql_value(r['year']),
            escape_sql_value(r['quarter']),
            escape_sql_value(r['metric_type']),
            escape_sql_value(r['metric_name']),
            escape_sql_value(r['unit']),
            escape_sql_value(r['china_zone']),
            escape_sql_value(r['china_zone_leader']),
            escape_sql_value(r['region']),
            escape_sql_value(r['position_type']),
            escape_sql_value(r['person_name']),
            escape_sql_value(r['dimension_type']),
            escape_sql_value(r['dimension_name']),
            escape_sql_value(r['target_value']),
            escape_sql_value(r['actual_value']),
        ]
        values_list.append(f"({', '.join(values)})")
    
    sql = f"""INSERT INTO sales_data (year, quarter, metric_type, metric_name, unit, china_zone, china_zone_leader, region, position_type, person_name, dimension_type, dimension_name, target_value, actual_value) VALUES
{',\n'.join(values_list)};"""
    
    # 保存到文件
    with open(f'/tmp/batch_{batch_num//batch_size + 1}.sql', 'w', encoding='utf-8') as f:
        f.write(sql)
    
    print(f'批次 {batch_num//batch_size + 1}: {len(batch)} 条')

print(f'\n共生成 {(len(remaining) + batch_size - 1) // batch_size} 个批次文件')
