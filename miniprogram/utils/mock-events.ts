import { EventItem } from './waterfall-layout';

/**
 * 示例页用的 30 条 mock 活动数据。
 *
 * 全部为虚构测试数据，不含任何真实企业名称或个人信息。
 * 第 4 条故意使用一个不可达的封面地址，用于验证「封面加载失败显示占位图」。
 */

const VENUES = [
  '智造空间·A 厅',
  '数字服务空间·B 厅',
  '绿色产业空间·路演厅',
  '跨境服务空间·沙龙区',
  '科技服务空间·多功能厅',
  '装备制造空间·洽谈室',
];

const TYPES = ['闭门会', '会员专享', '公开课', '供需对接会', '政策解读会'];

const ACCESS = ['闭门会', '会员专享', '公开活动', '公开活动', '公开活动'];

const TITLES = [
  '智能制造产业链协同闭门座谈会',
  '会员企业专享·跨境合规实务分享',
  '数字化转型公开课：从试点到规模化',
  '封面图加载失败场景的兜底占位示例',
  '新能源供应链上下游需求对接会',
  '会员服务专享：政策申报要点解读',
  '中小企业质量提升公开培训',
  '产业园区招商协同闭门交流',
  '专享活动：财务合规风险自查',
  '数字会员卡与积分运营实战分享',
  '先进制造装备供需对接专场',
  '专享闭门：年度经营复盘与规划',
  '绿色供应链标准体系公开课',
  '会员专享：知识产权保护实务',
  '产业数字化转型标杆案例闭门会',
  '知识产权运营服务公开分享',
  '专享活动：人才招引政策答疑',
  '中小企业融资路演对接专场',
  '会员专享：品牌出海路径闭门研讨',
  '园区服务升级公开说明会',
  '专享活动：专精特新申报辅导',
  '上下游供需匹配效率提升闭门会',
  '产业协同平台使用公开培训',
  '会员专享：跨境税务筹划实务',
  '技术改造与数字化补贴对接会',
  '专享闭门：年度供应链风险评估',
  '会员服务标准化公开课',
  '专享活动：研发管理工具闭门分享',
  '产业链图谱共建闭门研讨',
  '中小企业公益服务公开说明会',
];

/**
 * 生成 30 条 mock 活动。
 *
 * @returns mock 活动列表
 */
export function createMockEvents(): EventItem[] {
  const items: EventItem[] = [];
  for (let i = 0; i < TITLES.length; i += 1) {
    const coverW = 600;
    // 构造三种封面比例：正常（1.0）、偏宽（0.6，会被裁到 0.75）、偏高（1.8，会被裁到 1.5）
    const ratios = [1.0, 0.6, 1.8, 1.25, 0.9, 1.4];
    const ratio = ratios[i % ratios.length];
    // 第 4 条（下标 3）使用不可达地址，验证封面失败占位图
    const brokenCover = i === 3;
    items.push({
      id: `mock-event-${String(i + 1).padStart(3, '0')}`,
      title: TITLES[i],
      cover_url: brokenCover
        ? '/assets/covers/broken-cover.png'
        : `/assets/covers/cover-${(i % 6) + 1}.png`,
      cover_w: coverW,
      cover_h: Math.round(coverW * ratio),
      start_at: `2026-12-${String((i % 28) + 1).padStart(2, '0')}T${String(9 + (i % 12)).padStart(2, '0')}:30:00+08:00`,
      venue_name: VENUES[i % VENUES.length],
      event_type: TYPES[i % TYPES.length],
      access_level: ACCESS[i % ACCESS.length],
      remaining: i % 4 === 0 ? 3 : 20 + (i % 30),
      badge: i % 5 === 0 ? '热门' : i % 5 === 1 ? '新上' : '',
      locked: i % 7 === 3,
    });
  }
  return items;
}
