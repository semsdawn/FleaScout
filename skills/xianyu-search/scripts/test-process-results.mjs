/**
 * 自动化测试：验证 process-results.mjs 的去重、反引流、商贩识别、详情合并与打分逻辑
 */
import assert from 'node:assert/strict';
import { processItems } from './process-results.mjs';

const mockRaw = {
  meta: { platform: 'xianyu', keyword: 'Mac mini M4', pagesScraped: 2 },
  items: [
    // 1. 优质个人好价
    {
      itemId: '1001',
      title: '自用 Mac mini M4 16+256 国行箱说全 无拆修',
      price: 3350,
      wantCount: 14,
      location: '上海',
      url: 'https://www.goofish.com/item?id=1001',
      tags: ['包邮', '信用极好', '验货宝'],
      seller: { name: '普通用户A', credit: '信用极好' }
    },
    // 2. 重复 itemId（应去重）
    {
      itemId: '1001',
      title: '自用 Mac mini M4 16+256 国行箱说全 无拆修',
      price: 3350,
      wantCount: 14,
      location: '上海',
      url: 'https://www.goofish.com/item?id=1001',
      tags: ['包邮'],
      seller: { name: '普通用户A', credit: '信用极好' }
    },
    // 3. 低价占位引流贴（应过滤）
    {
      itemId: '1002',
      title: 'Mac mini M4 16+256 私聊报价 拍前联系 非实价',
      price: 1,
      wantCount: 50,
      location: '深圳',
      url: 'https://www.goofish.com/item?id=1002',
      tags: [],
      seller: { name: '引流号', credit: '信用良好' }
    },
    // 4. 回收/求购贴（应过滤）
    {
      itemId: '1003',
      title: '高价回收 Mac mini M4 16+256 全新二手都收',
      price: 3000,
      wantCount: 2,
      location: '广州',
      url: 'https://www.goofish.com/item?id=1003',
      tags: [],
      seller: { name: '回收商', credit: '信用优秀' }
    },
    // 5. 商贩批量铺货（3条同卖家，应标记 isMerchantLikely=true 且降权）
    {
      itemId: '1004',
      title: 'Mac mini M4 16+256 实体店大量现货 质保一年',
      price: 3450,
      wantCount: 8,
      location: '深圳',
      url: 'https://www.goofish.com/item?id=1004',
      tags: ['鱼小铺'],
      seller: { name: '华强北数码店', credit: '信用优秀' }
    },
    {
      itemId: '1005',
      title: 'Mac mini M4 16+256 实体店发货',
      price: 3500,
      wantCount: 5,
      location: '深圳',
      url: 'https://www.goofish.com/item?id=1005',
      tags: [],
      seller: { name: '华强北数码店', credit: '信用优秀' }
    },
    {
      itemId: '1006',
      title: 'Mac mini M4 16+256 现货秒发',
      price: 3520,
      wantCount: 3,
      location: '深圳',
      url: 'https://www.goofish.com/item?id=1006',
      tags: [],
      seller: { name: '华强北数码店', credit: '信用优秀' }
    },
    // 6. 有瑕疵个人卖家（保留但带风险提示）
    {
      itemId: '1007',
      title: 'Mac mini M4 16+256 机身有轻微磕碰 不退不换',
      price: 3200,
      wantCount: 9,
      location: '北京',
      url: 'https://www.goofish.com/item?id=1007',
      tags: ['信用良好'],
      seller: { name: '个人卖家B', credit: '信用良好' }
    },
    // 7. 已下架商品（详情合并后应自动剔除）
    {
      itemId: '1008',
      title: 'Mac mini M4 16+256 急出',
      price: 3100,
      wantCount: 20,
      location: '杭州',
      url: 'https://www.goofish.com/item?id=1008',
      tags: [],
      seller: { name: '卖家C', credit: '信用极好' }
    }
  ]
};

const mockDetails = {
  details: [
    {
      status: 'ok',
      itemId: '1001',
      price: 3350,
      discountPrice: 3300,
      sellerActiveTime: '10分钟前来过',
      specs: { '品牌': 'Apple', '内存容量': '16GB', '功能状态': '功能完好无维修' },
      description: '2025年1月官网购入，箱说发票齐全，功能完好无维修无暗病无磕碰，一直放桌面轻度使用，外观几乎全新，支持同城上海自提或走验货宝。',
      publishTime: '3小时前发布',
      viewCount: 320,
      seller: { name: '普通用户A', credit: '信用极好', statsText: '卖出12件 · 好评率100%' }
    },
    {
      status: 'unavailable',
      itemId: '1008',
      message: '商品已卖出或已下架'
    }
  ]
};

const res = processItems(mockRaw, mockDetails, {
  keyword: 'Mac mini M4',
  minPrice: 2500,
  maxPrice: 4000,
  include: ['M4', '16'],
  exclude: ['配件'],
  location: '上海',
  strictLocation: false,
  excludeMerchants: false
});

assert.equal(res.meta.validCount, 5, '有效商品数应为 5（剔除重复/引流/回收/已下架）');
assert.equal(res.items[0].itemId, '1001', 'Top 1 应为上海个人信用极好且已核验详情的商品 1001');
assert.equal(res.items[0].detailEnriched, true, '1001 应已合并详情');
assert.equal(res.items[0].riskFlags.length, 0, '否定前缀“无维修/无暗病/无磕碰”不应被误判为风险');
assert.equal(res.items[0].specs['内存容量'], '16GB', '1001 应保留结构化 specs');
assert.equal(res.items[0].discountPrice, 3300, '1001 应保留小刀价 discountPrice');
assert.equal(res.stats.filterBreakdown.bait_or_placeholder, 1, '应过滤 1 条引流贴');
assert.equal(res.stats.filterBreakdown.buyback_or_rent, 1, '应过滤 1 条回收贴');
assert.equal(res.stats.filterBreakdown.unavailable, 1, '应过滤 1 条已下架商品');

const merchantItem = res.items.find(i => i.itemId === '1004');
assert.equal(merchantItem.seller.isMerchantLikely, true, '华强北数码店应识别为疑似商贩');
assert.equal(merchantItem.seller.listingCountInBatch, 3, '同批铺货次数应为 3');

const defectItem = res.items.find(i => i.itemId === '1007');
assert.ok(defectItem.riskFlags.length >= 2, '1007 应标注磕碰与不退不换风险');

console.log('✅ All assertions passed! Top 1:', res.items[0].itemId, 'Score:', res.items[0].score);
