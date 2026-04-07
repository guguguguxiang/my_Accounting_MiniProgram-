

# 记账小程序 技术架构与设计文档 (TECH_DESIGN)

## 1. 技术栈说明

- **核心框架**：微信小程序原生框架（WXML + WXSS + JS + JSON）。
- **数据持久化**：微信原生本地缓存 API（`wx.setStorageSync` / `wx.getStorageSync`）。
- **图表绘制**：微信原生 `<canvas>` 组件（`type="2d"` API），**绝对不使用** ECharts 等第三方体积较大的图表库。
- **UI 依赖**：零第三方依赖，纯手写 CSS Flex 布局。

------

## 2. 目录结构规划

Plaintext

```
├── app.js                 # 全局逻辑
├── app.json               # 全局配置（配置页面路由、导航栏等）
├── app.wxss               # 全局样式（公共色值、Flex 公共类等）
├── assets/                # 静态资源目录
│   └── icons/             # 存放分类图标、Tabbar图标等
├── pages/                 # 页面目录
│   ├── index/             # 首页（收支明细）
│   ├── add/               # 添加记录页（记一笔）
│   └── statistics/        # 统计页（图表与排行）
├── components/            # 自定义组件目录（可选封装）
│   ├── custom-keyboard/   # 自定义数字键盘组件（用于 add 页面）
│   └── donut-chart/       # 自定义环形图组件（用于 statistics 页面）
└── utils/                 # 工具类目录
    ├── storage.js         # 数据存储核心封装
    └── util.js            # 基础工具（日期格式化、金额处理等）
```

------

## 3. 数据结构设计 (Data Schema)

所有的记账数据将以一个对象数组（Array of Objects）的形式存放在本地缓存中，统一存储键名为 `ACCOUNT_RECORDS`。

### 3.1 单条账单记录 (Record Object) 结构

JavaScript

```
{
  "id": 1698765432000,          // 唯一主键：使用时间戳生成 (Number)
  "type": "expense",            // 账单类型：'expense' (支出) | 'income' (收入) (String)
  "categoryId": "c_food",       // 分类唯一标识 (String)
  "categoryName": "餐饮",       // 分类名称，如"餐饮"、"工资" (String)
  "categoryIcon": "icon-food",  // 分类图标的路径或类名标识 (String)
  "amount": 32.00,              // 金额：保留两位小数 (Number)
  "date": "2023-10-15",         // 账单归属日期：格式 YYYY-MM-DD (String)
  "remark": "星巴克咖啡",       // 备注说明 (String)
  "createTime": 1698765432000   // 创建时间戳 (Number)
}
```

### 3.2 页面展示用数据结构 (按日期分组计算后)

为了在首页渲染列表，需要将扁平的数组转换为嵌套的按日分组结构：

JavaScript

```
[
  {
    "dateStr": "2023-10-15",     // 显示的日期标题（可转化为"今天"、"昨天"）
    "dayIncome": 0,              // 当日总收入
    "dayExpense": 32.00,         // 当日总支出
    "list": [ /* 属于该日期的 Record Object 列表 */ ]
  }
]
```

------

## 4. 核心工具类封装 (utils/storage.js)

为了避免在页面中到处写原生的缓存 API 导致代码冗余，必须在 `utils/storage.js` 中封装以下核心方法：

1. **`saveRecord(record)`**：
   - 逻辑：读取旧列表 -> 将新 `record` `unshift` 到数组头部 -> 重新 `wx.setStorageSync`。
2. **`getRecords()`**：
   - 逻辑：读取所有记录，如果为空则返回 `[]`。
3. **`deleteRecord(id)`**：
   - 逻辑：读取列表 -> 根据 `id` 过滤掉该条目 -> 重新保存。
4. **`getMonthRecords(year, month)`**：
   - 逻辑：读取所有记录 -> 提取 `date` 字段前缀与 `YYYY-MM` 匹配的记录 -> 返回筛选后的数组。

------

## 5. 关键技术点实现方案

### 5.1 首页：列表性能与交互

- **上拉加载与下拉刷新**：使用 `app.json` 中配置 `enablePullDownRefresh: true`，在 `onPullDownRefresh` 中重新调用 `getRecords()`。
- **金额颜色处理**：在 WXML 中使用三元运算符，`item.type === 'expense'` 给类名 `.text-red`，否则 `.text-green`。

### 5.2 记一笔页：自定义数字键盘逻辑

- 页面取消原生输入框（不触发系统键盘）。
- 维护一个内部的 `amountStr`（String 类型），初始为 `'0'`。
- **输入拦截逻辑**：
  - 首位是 `0` 时，输入非 `.` 字符，则直接替换。
  - 限制小数点后最多只能输入两位（利用正则表达式或字符串拆分判断）。
  - 只能包含一个小数点。
- 点「完成」时，将 `amountStr` `parseFloat()` 转换为数字并校验是否 `> 0`。

### 5.3 统计页：原生 Canvas 环形图绘制

- 在 WXML 中定义 `<canvas type="2d" id="donutCanvas"></canvas>`。
- **获取上下文**：在 `onReady` 生命周期中，使用 `wx.createSelectorQuery()` 获取 canvas 节点和上下文 (`ctx`)。
- **绘制逻辑**：
  - 遍历该月各大类支出的占比。
  - 使用 `ctx.arc()` 按起始弧度和结束弧度绘制彩色圆弧，设置 `lineWidth` 制造中空效果（环形）。
  - 每次切换月份重新计算数据时，先 `ctx.clearRect()` 清空画布，再重新绘制。