/**
 * 双列瀑布流 · 纯逻辑层
 *
 * 本文件不依赖任何小程序运行时 API（无 wx、无 Component、无 setData），因此可以在 Node
 * 环境里用 vitest 直接断言。组件层（components/event-waterfall、components/event-card）
 * 只负责「把本文件算出来的结果渲染出来」，不重复实现任何高度估算或分列规则。
 *
 * 对应工单：2196【S3-MINI-048】会员空间平台 · 双列瀑布流活动卡片组件与左右列高度平衡。
 */

/** 活动卡片数据结构，字段与 GET /api/mini/events 的返回保持一致。 */
export interface EventItem {
  /** 活动唯一标识，点击时透传给 tap 事件。 */
  id: string;
  /** 活动标题，最多两行展示，超出省略。 */
  title: string;
  /** 封面图地址。 */
  cover_url: string;
  /** 封面原始宽度（px）。 */
  cover_w: number;
  /** 封面原始高度（px）。 */
  cover_h: number;
  /** 开始时间，ISO 字符串。 */
  start_at: string;
  /** 空间名称。 */
  venue_name: string;
  /** 活动类型，例如「闭门会」「会员专享」「公开课」。 */
  event_type: string;
  /** 准入级别，例如「闭门会」「会员专享」。 */
  access_level: string;
  /** 剩余名额；剩余不多时卡片上提示「仅剩 N 席」。 */
  remaining: number;
  /** 角标文案，例如「热门」「新上」。 */
  badge?: string;
  /** 是否已锁定（未解锁的会员专享内容）。 */
  locked?: boolean;
}

/** 布局常量（rpx 为小程序端单位）。 */
export const LAYOUT_CONST = {
  /** 左右两列之间的间距，单位 rpx。 */
  columnGap: 16,
  /** 页面左右外边距合计，单位 rpx（左右各 24）。 */
  pagePadding: 48,
  /** 卡片宽度扣除的内边距合计，单位 rpx（左右各 16）。 */
  cardPaddingX: 32,
  /** 卡片内边距合计（上下），单位 rpx。 */
  cardPaddingY: 24,
  /** 卡片封面比例下限；低于此值按 aspectFill 裁切。 */
  minAspectRatio: 0.75,
  /** 卡片封面比例上限；高于此值按 aspectFill 裁切。 */
  maxAspectRatio: 1.5,
  /** 单行标题高度，单位 rpx。 */
  titleLineHeight: 40,
  /** 标题最多两行。 */
  maxTitleLines: 2,
  /** 封面下方固定文字区高度（类型标签行 + 时间行 + 空间名行），单位 rpx。 */
  metaBlockHeight: 108,
  /** 剩余名额提示阈值：remaining 小于等于该值时显示「仅剩 N 席」。 */
  remainingThreshold: 5,
  /** 标题字号，单位 rpx。 */
  titleFontSize: 28,
} as const;

/** 一张卡片分配后的结果。 */
export interface PlacedCard {
  /** 原活动数据。 */
  item: EventItem;
  /** 落在左列（0）还是右列（1）。 */
  column: 0 | 1;
  /** 该卡片的估算总高度（封面 + 文字区 + 内边距），单位 rpx。 */
  estimatedHeight: number;
  /** 封面展示高度，单位 rpx。 */
  coverHeight: number;
  /** 标题占用的行数（1 或 2）。 */
  titleLines: number;
}

/** 一次分配的整体结果。 */
export interface LayoutResult {
  /** 按分配顺序排列的卡片。 */
  cards: PlacedCard[];
  /** 左列卡片。 */
  left: PlacedCard[];
  /** 右列卡片。 */
  right: PlacedCard[];
  /** 左列累计高度，单位 rpx。 */
  leftHeight: number;
  /** 右列累计高度，单位 rpx。 */
  rightHeight: number;
}

/**
 * 计算卡片宽度：卡片宽度 =（屏幕宽 − 48rpx）/ 2。
 *
 * @param screenWidth 屏幕宽度，单位 rpx
 * @returns 卡片宽度，单位 rpx
 */
export function calcCardWidth(screenWidth: number): number {
  const usable = Number(screenWidth) - LAYOUT_CONST.pagePadding;
  return Math.max(Math.floor(usable / 2), 1);
}

/**
 * 计算封面展示高度。
 *
 * 规则（需求原文）：封面高度按 cover_h / cover_w 计算，比例限制在 0.75–1.5 之间，
 * 超出用 aspectFill 裁切。
 *
 * @param item 活动数据
 * @param cardWidth 卡片宽度，单位 rpx
 * @returns 封面高度，单位 rpx（取整，避免小数累计误差）
 */
export function calcCoverHeight(item: EventItem, cardWidth: number): number {
  const w = Number(item?.cover_w);
  const h = Number(item?.cover_h);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    // 宽高缺失或非法时退回比例上限，等价于 aspectFill 的最大裁切高度。
    return Math.round(cardWidth * LAYOUT_CONST.maxAspectRatio);
  }
  let ratio = h / w;
  if (!Number.isFinite(ratio) || ratio <= 0) {
    ratio = LAYOUT_CONST.maxAspectRatio;
  }
  ratio = Math.min(Math.max(ratio, LAYOUT_CONST.minAspectRatio), LAYOUT_CONST.maxAspectRatio);
  return Math.round(cardWidth * ratio);
}

/**
 * 估算标题行数。
 *
 * 需求只要求「最多两行标题（超出省略）」，因此这里用近似折算：汉字/全角字符算 1 个字位，
 * 其它字符算 0.5 个字位，再除以每行可容纳的字位数。
 *
 * @param title 标题文本
 * @param cardWidth 卡片宽度，单位 rpx
 * @param fontSize 标题字号，单位 rpx
 * @returns 行数，取值 1 或 2
 */
export function calcTitleLines(title: string, cardWidth: number, fontSize = LAYOUT_CONST.titleFontSize): number {
  const text = String(title ?? '');
  if (!text) return 1;
  const usable = Math.max(cardWidth - LAYOUT_CONST.cardPaddingX, 1);
  const perLine = Math.max(Math.floor(usable / fontSize), 1);
  let units = 0;
  for (const ch of text) {
    units += /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : 0.5;
  }
  const lines = Math.ceil(units / perLine);
  return Math.min(Math.max(lines, 1), LAYOUT_CONST.maxTitleLines);
}

/**
 * 计算一张卡片的估算总高度。
 *
 * 累计高度 = 封面高度 + 按标题行数估算的文字区高度。
 *
 * @param item 活动数据
 * @param cardWidth 卡片宽度，单位 rpx
 * @returns 卡片总高度，单位 rpx
 */
export function calcCardHeight(item: EventItem, cardWidth: number): number {
  const coverHeight = calcCoverHeight(item, cardWidth);
  const titleLines = calcTitleLines(item?.title, cardWidth);
  const textBlock = titleLines * LAYOUT_CONST.titleLineHeight + LAYOUT_CONST.metaBlockHeight;
  return coverHeight + textBlock + LAYOUT_CONST.cardPaddingY;
}

/**
 * 双列分配：逐条放入当前累计高度更低的一列。
 *
 * 关键不变量（验收标准 2 的基础）：卡片高度只取决于该卡片自身的数据，与它落在哪一列、
 * 以及前后有哪些卡片无关。因此分配过程是「前缀稳定」的——对同一批数据的前 N 条单独分配，
 * 结果与分配全部数据后取前 N 条完全一致。追加第二页数据时，已渲染卡片的位置不会改变。
 *
 * 平衡性不变量（验收标准 1 的基础）：每放入一张卡片，两列累计高度差不超过已放入的
 * 最高单张卡片高度。设当前差为 d ≥ 0，放入高度 h 后新差为 |d − h| ≤ max(d, h)，
 * 由归纳法得证。
 *
 * @param items 活动列表
 * @param cardWidth 卡片宽度，单位 rpx
 * @returns 分配结果
 */
export function assignColumns(items: EventItem[], cardWidth: number): LayoutResult {
  const list = Array.isArray(items) ? items : [];
  const cards: PlacedCard[] = [];
  const left: PlacedCard[] = [];
  const right: PlacedCard[] = [];
  let leftHeight = 0;
  let rightHeight = 0;

  for (const item of list) {
    const coverHeight = calcCoverHeight(item, cardWidth);
    const titleLines = calcTitleLines(item?.title, cardWidth);
    const estimatedHeight =
      coverHeight + titleLines * LAYOUT_CONST.titleLineHeight + LAYOUT_CONST.metaBlockHeight + LAYOUT_CONST.cardPaddingY;
    // 累计高度更低的一列；完全相等时固定进左列，保证结果确定、可重现。
    const column: 0 | 1 = leftHeight <= rightHeight ? 0 : 1;
    const placed: PlacedCard = { item, column, estimatedHeight, coverHeight, titleLines };
    cards.push(placed);
    if (column === 0) {
      left.push(placed);
      leftHeight += estimatedHeight;
    } else {
      right.push(placed);
      rightHeight += estimatedHeight;
    }
  }

  return { cards, left, right, leftHeight, rightHeight };
}

/**
 * 计算两列累计高度差。
 *
 * @param result 分配结果
 * @returns 绝对高度差，单位 rpx
 */
export function columnHeightDiff(result: LayoutResult): number {
  return Math.abs(result.leftHeight - result.rightHeight);
}

/**
 * 计算已分配卡片中的最高单张卡片高度。
 *
 * @param result 分配结果
 * @returns 最高卡片高度，单位 rpx（空列表时为 0）
 */
export function maxCardHeight(result: LayoutResult): number {
  return result.cards.reduce((max, c) => Math.max(max, c.estimatedHeight), 0);
}

/**
 * 检查一批数据是否满足「左右列总高度差不超过最高的单张卡片高度」。
 *
 * @param items 活动列表
 * @param cardWidth 卡片宽度，单位 rpx
 * @returns 是否满足
 */
export function isBalanced(items: EventItem[], cardWidth: number): boolean {
  const result = assignColumns(items, cardWidth);
  if (result.cards.length === 0) return true;
  return columnHeightDiff(result) <= maxCardHeight(result);
}

/**
 * 校验「追加数据后前面卡片的位置不变」。
 *
 * @param all 追加后的完整列表
 * @param pageSize 第一页条数
 * @param cardWidth 卡片宽度，单位 rpx
 * @returns 前面 pageSize 张卡片的列归属与高度是否完全一致
 */
export function isAppendStable(all: EventItem[], pageSize: number, cardWidth: number): boolean {
  const full = assignColumns(all, cardWidth);
  const head = assignColumns(all.slice(0, pageSize), cardWidth);
  if (head.cards.length !== full.cards.slice(0, head.cards.length).length) return false;
  for (let i = 0; i < head.cards.length; i += 1) {
    const a = head.cards[i];
    const b = full.cards[i];
    if (a.column !== b.column) return false;
    if (a.estimatedHeight !== b.estimatedHeight) return false;
    if (a.coverHeight !== b.coverHeight) return false;
    if (a.titleLines !== b.titleLines) return false;
    if (a.item?.id !== b.item?.id) return false;
  }
  return true;
}

/**
 * 组件 setData 用的扁平状态。
 */
export interface LayoutState {
  /** 左列渲染数据。 */
  leftCards: PlacedCard[];
  /** 右列渲染数据。 */
  rightCards: PlacedCard[];
  /** 卡片宽度，单位 rpx。 */
  cardWidth: number;
  /** 左右两列累计高度差，单位 rpx。 */
  heightDiff: number;
}

/**
 * 组件层唯一的入口：把 items 转成左右两列的渲染数据。
 *
 * 组件（event-waterfall）只调用这一个函数，不自己实现任何高度估算或分列规则；
 * 因此单测断言本函数的输出，就等价于断言组件渲染出来的左右列内容。
 *
 * @param items 活动列表
 * @param screenWidth 屏幕宽度，单位 rpx（设计稿基准 750）
 * @returns 组件状态
 */
export function buildLayoutState(items: EventItem[], screenWidth = 750): LayoutState {
  const cardWidth = calcCardWidth(screenWidth);
  const result = assignColumns(items, cardWidth);
  return {
    leftCards: result.left,
    rightCards: result.right,
    cardWidth,
    heightDiff: Math.abs(result.leftHeight - result.rightHeight),
  };
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/**
 * 格式化开始时间为「M 月 D 日 周X HH:mm」。
 *
 * @param startAt ISO 时间字符串
 * @returns 形如「12 月 8 日 周一 14:30」的文本；输入非法时返回空串
 */
export function formatStartAt(startAt: string): string {
  if (!startAt) return '';
  const d = new Date(startAt);
  if (Number.isNaN(d.getTime())) return '';
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const weekday = WEEKDAYS[d.getDay()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${month} 月 ${day} 日 周${weekday} ${hh}:${mm}`;
}

/**
 * 判断是否需要显示剩余名额提示：remaining ≤ 5。
 *
 * @param remaining 剩余名额
 * @returns 是否显示
 */
export function shouldShowRemaining(remaining: number): boolean {
  const n = Number(remaining);
  return Number.isFinite(n) && n <= LAYOUT_CONST.remainingThreshold;
}

/**
 * 生成剩余名额提示文案。
 *
 * @param remaining 剩余名额
 * @returns 形如「仅剩 3 席」；不满足展示条件时返回空串
 */
export function formatRemaining(remaining: number): string {
  if (!shouldShowRemaining(remaining)) return '';
  return `仅剩 ${Number(remaining)} 席`;
}

/**
 * 判断是否为闭门会（用于角标展示）。
 *
 * @param item 活动数据
 * @returns 是否闭门会
 */
export function isClosedDoor(item: EventItem): boolean {
  const access = String(item?.access_level ?? '');
  const type = String(item?.event_type ?? '');
  return access.includes('闭门') || type.includes('闭门');
}

/**
 * 判断是否为会员专享（用于角标展示）。
 *
 * @param item 活动数据
 * @returns 是否会员专享
 */
export function isMemberOnly(item: EventItem): boolean {
  const access = String(item?.access_level ?? '');
  const type = String(item?.event_type ?? '');
  return access.includes('会员专享') || type.includes('会员专享');
}

/**
 * 组件直接可用的行数据（把纯逻辑结果转成 setData 友好的扁平结构）。
 *
 * @param result 分配结果
 * @returns 左右两列的行数组
 */
export function toColumnRows(result: LayoutResult): { left: PlacedCard[]; right: PlacedCard[] } {
  return { left: result.left, right: result.right };
}
