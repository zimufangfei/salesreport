# 项目上下文 - 销售业绩分析报表

## 应用概述

这是一个**销售业绩分析报表**网页应用，支持季度考核模式下的销售数据分析。

**核心功能**：
- 中国地图可视化展示（三大指标：医院植入量、新医院开发、渠道销售）
- 目标与业绩数据上传与存储
- 多维度业绩分析（中国区/南北中国区/大区/个人）
- 季度销售龙虎榜
- 数据表格查询与导出

**组织架构**：
- 中国区 → 南北中国区 → 大区 → 省区 → 个人
- 北中国区：华北一区、华北二区、西北区
- 南中国区：华东区、华中区、华南区、西南区

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
│   ├── build.sh            # 构建脚本
│   ├── dev.sh              # 开发环境启动脚本
│   ├── prepare.sh          # 预处理脚本
│   └── start.sh            # 生产环境启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   ├── components/ui/      # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

- 项目文件（如 app 目录、pages 目录、components 等）默认初始化到 `src/` 目录下。

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**

## 数据统计规则（核心规范，必须严格遵守）

### 数据层级关系

```
中国区（汇总）
├── 南中国区（高级大区经理：刘伟）
│   ├── 华东区（大区经理：赵菡）
│   ├── 华中区（大区经理：叶曦曦）
│   ├── 华南区（大区经理：丘晓林）
│   └── 西南区（大区经理：蔡培）
└── 北中国区（高级大区经理：陈璀）
    ├── 华北一区（大区经理：黄雷）
    ├── 华北二区（大区经理：杨亚辉）
    └── 西北区（大区经理：张豪）
```

### 核心统计规则

#### 1. 中国区汇总

| 指标 | 计算规则 |
|------|----------|
| 医院植入量 | region='南中国区' 或 '北中国区' 的数据之和 |
| 渠道销售 | region='南中国区' 或 '北中国区' 的数据之和 |
| 新医院开发 | position_type='大区经理' 的数据之和（所有大区） |

**重要**：医院植入量、渠道销售不限制 position_type，只要 region 是南中国区或北中国区即可。

#### 2. 南中国区 / 北中国区

| 指标 | 计算规则 |
|------|----------|
| 医院植入量 | region='南中国区'/'北中国区'（不限制 position_type） |
| 渠道销售 | region='南中国区'/'北中国区'（不限制 position_type） |
| 新医院开发 | position_type='大区经理' 且 china_zone='南中国区'/'北中国区' 的数据之和 |

**区域划分**：
- 南中国区：华东区、华中区、华南区、西南区
- 北中国区：华北一区、华北二区、西北区

#### 3. 大区数据

- **筛选条件**：`position_type='大区经理'` 且 `region=相应大区`
- **适用范围**：7个大区（华东区、华中区、华南区、西南区、华北一区、华北二区、西北区）

#### 4. 个人数据

- **筛选条件**：`position_type in ('省区经理', '销售代表')`
- **显示字段**：person_name（姓名）

### 年度计算规则

- 年度目标/业绩 = 各季度目标/业绩之和（Q1 + Q2 + Q3 + Q4）
- YTD累计 = 从Q1到当前季度的累加

### 绩效等级规则（重要）

根据达成率评定绩效等级，应用于业绩报表的达成率对比图和龙虎榜：

| 达成率范围 | 等级 | 标签 | 颜色 |
|------------|------|------|------|
| >= 125% | O | 卓越 | 紫色 |
| >= 105% | E | 优秀 | 绿色 |
| >= 85% | M | 合格 | 蓝色 |
| >= 65% | B | 不合格 | 橙色 |
| < 65% | N | 差 | 红色 |

**显示格式**：`达成率 [等级]`，例如 `88% [M]`

### 各页面应用规则

| 页面 | 中国区 | 南北中国区 | 大区 | 个人 |
|------|--------|------------|------|------|
| 仪表盘 | 按上述规则 | 按上述规则 | position_type='大区经理' | - |
| 业绩分析 | 按上述规则 | 按上述规则 | position_type='大区经理' | position_type in ('省区经理','销售代表') |
| 龙虎榜 | - | region='南中国区'/'北中国区' | position_type='大区经理' | position_type in ('省区经理','销售代表') |
| 数据表格 | - | - | - | 显示所有数据 |

### 数据库字段说明

| 字段名 | 说明 | 示例值 |
|--------|------|--------|
| year | 绩效年度 | 2026 |
| quarter | 季度（1-4） | 1 |
| metric_type | 指标类型 | hospital_implant, channel_sales, new_hospital |
| position_type | 职位类别 | 高级大区经理、大区经理、省区经理、销售代表 |
| region | 区域 | 南中国区、北中国区、华东区、华中区等 |
| china_zone | 南北中国区 | 南中国区、北中国区 |
| person_name | 姓名 | 刘伟、陈璀、赵菡等 |
| target_value | 季度目标 | 数值 |
| actual_value | 季度业绩 | 数值 |

**重要提示**：以上规则必须在整个应用中一致使用，不因数据库数据变化而失效。
