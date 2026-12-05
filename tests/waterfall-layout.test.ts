import { describe, expect, it } from 'vitest';
import {
  EventItem,
  LAYOUT_CONST,
  assignColumns,
  buildLayoutState,
  calcCardHeight,
  calcCardWidth,
  calcCoverHeight,
  calcTitleLines,
  columnHeightDiff,
  formatRemaining,
  formatStartAt,
  isAppendStable,
  isBalanced,
  isClosedDoor,
  isMemberOnly,
  maxCardHeight,
  shouldShowRemaining,
} from '../miniprogram/utils/waterfall-layout';

/** 750rpx 设计稿基准宽度下的卡片宽度：(750 - 48) / 2 = 351。 */
const SCREEN_WIDTH = 750;
const CARD_WIDTH = calcCardWidth(SCREEN_WIDTH);

/**
 * 构造一条测试活动。
 *
 * @param overrides 需要覆盖的字段
 * @returns 活动数据
 */
function makeItem(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-default',
    title: '测试活动',
    cover_url: '/assets/covers/cover-1.png',
    cover_w: 600,
    cover_h: 600,
    start_at: '2026-12-08T14:30:00+08:00',
    venue_name: '测试空间',
    event_type: '公开课',
    access_level: '公开活动',
    remaining: 20,
    badge: '',
    locked: false,
    ...overrides,
  };
}

/**
 * 验收标准 1 用的 10 条「已知宽高」数据。
 *
 * 宽高比刻意覆盖：正方形、竖版（被裁到 1.5）、横版（被裁到 0.75）、以及非法宽高。
 * 每条的 cover_w / cover_h 固定，可人工核对期望高度。
 */
const TEN_ITEMS: EventItem[] = [
  makeItem({ id: 'evt-01', title: '短标题', cover_w: 600, cover_h: 600 }), // 比例 1.00
  makeItem({ id: 'evt-02', title: '竖版封面', cover_w: 600, cover_h: 1200 }), // 比例 2.00 → 裁到 1.50
  makeItem({ id: 'evt-03', title: '横版封面', cover_w: 600, cover_h: 300 }), // 比例 0.50 → 裁到 0.75
  makeItem({
    id: 'evt-04',
    title: '这是一条标题很长的活动文案用来验证标题行数上限为两行的截断行为是否正确',
    cover_w: 600,
    cover_h: 750,
  }), // 比例 1.25，长标题
  makeItem({ id: 'evt-05', title: '短标题', cover_w: 600, cover_h: 600 }),
  makeItem({ id: 'evt-06', title: '竖版封面', cover_w: 600, cover_h: 960 }), // 比例 1.60 → 裁到 1.50
  makeItem({ id: 'evt-07', title: '短标题', cover_w: 600, cover_h: 540 }), // 比例 0.90
  makeItem({ id: 'evt-08', title: '横版封面', cover_w: 600, cover_h: 360 }), // 比例 0.60 → 裁到 0.75
  makeItem({ id: 'evt-09', title: '短标题', cover_w: 600, cover_h: 600 }),
  makeItem({ id: 'evt-10', title: '竖版封面', cover_w: 600, cover_h: 1050 }), // 比例 1.75 → 裁到 1.50
];

describe('布局常量', () => {
  it('列间距为 16rpx，页面左右外边距合计 48rpx', () => {
    expect(LAYOUT_CONST.columnGap).toBe(16);
    expect(LAYOUT_CONST.pagePadding).toBe(48);
  });

  it('卡片宽度 =（屏幕宽 − 48rpx）/ 2', () => {
    expect(calcCardWidth(750)).toBe(351);
    expect(calcCardWidth(375)).toBe(163);
    // 屏幕宽小于 48rpx 时至少返回 1，避免除零/负数
    expect(calcCardWidth(40)).toBe(1);
    expect(calcCardWidth(0)).toBe(1);
  });
});

describe('封面高度估算', () => {
  it('按 cover_h / cover_w 计算封面高度', () => {
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 600 }), CARD_WIDTH)).toBe(351);
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 300 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 0.75),
    );
  });

  it('比例超出 0.75–1.5 时按 aspectFill 裁切', () => {
    // 比例 2.00 → 上限 1.50
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 1200 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 1.5),
    );
    // 比例 0.50 → 下限 0.75
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 300 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 0.75),
    );
    // 边界值 0.75 与 1.50 原样保留
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 450 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 0.75),
    );
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: 900 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 1.5),
    );
  });

  it('封面宽高非法时退回比例上限，不抛异常', () => {
    expect(calcCoverHeight(makeItem({ cover_w: 0, cover_h: 600 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 1.5),
    );
    expect(calcCoverHeight(makeItem({ cover_w: 600, cover_h: -1 }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 1.5),
    );
    expect(calcCoverHeight(makeItem({ cover_w: NaN, cover_h: NaN }), CARD_WIDTH)).toBe(
      Math.round(CARD_WIDTH * 1.5),
    );
  });
});

describe('标题行数估算', () => {
  it('短标题为 1 行', () => {
    expect(calcTitleLines('短标题', CARD_WIDTH)).toBe(1);
    expect(calcTitleLines('', CARD_WIDTH)).toBe(1);
  });

  it('长标题最多 2 行（超出省略）', () => {
    const long = '这是一条非常非常非常非常非常非常非常非常长的活动标题文案用来验证标题行数上限';
    expect(calcTitleLines(long, CARD_WIDTH)).toBe(2);
  });

  it('任何输入的行数都不超过 2，也不小于 1', () => {
    for (const title of ['', 'a', '中'.repeat(500), 'A'.repeat(500)]) {
      const lines = calcTitleLines(title, CARD_WIDTH);
      expect(lines).toBeGreaterThanOrEqual(1);
      expect(lines).toBeLessThanOrEqual(2);
    }
  });
});

describe('卡片总高度', () => {
  it('卡片高度 = 封面高度 + 标题行数 × 行高 + 固定文字区 + 内边距', () => {
    const item = makeItem({ cover_w: 600, cover_h: 600, title: '短标题' });
    const expected =
      calcCoverHeight(item, CARD_WIDTH) +
      1 * LAYOUT_CONST.titleLineHeight +
      LAYOUT_CONST.metaBlockHeight +
      LAYOUT_CONST.cardPaddingY;
    expect(calcCardHeight(item, CARD_WIDTH)).toBe(expected);
  });
});

describe('验收标准 1 · 高度分配函数单元测试', () => {
  it('给定 10 条已知宽高的数据，左右列总高度差不超过最高的单张卡片高度', () => {
    const result = assignColumns(TEN_ITEMS, CARD_WIDTH);
    const diff = columnHeightDiff(result);
    const maxH = maxCardHeight(result);

    // 前置条件：确实是 10 条，且两列都被使用
    expect(result.cards).toHaveLength(10);
    expect(result.left.length + result.right.length).toBe(10);
    expect(result.left.length).toBeGreaterThan(0);
    expect(result.right.length).toBeGreaterThan(0);

    // 验收标准本体
    expect(diff).toBeLessThanOrEqual(maxH);
  });

  it('10 条数据的逐条分配与累计高度可被人工核对', () => {
    const result = assignColumns(TEN_ITEMS, CARD_WIDTH);
    const rows = result.cards.map((c, i) => ({
      index: i,
      id: c.item.id,
      column: c.column,
      coverHeight: c.coverHeight,
      titleLines: c.titleLines,
      estimatedHeight: c.estimatedHeight,
    }));
    // 前 4 条：累计高度递推，第 1 条进左列，之后按「更低的一列」交替
    expect(rows[0].column).toBe(0);
    expect(rows[0].coverHeight).toBe(Math.round(CARD_WIDTH * 1));
    expect(rows[1].column).toBe(1);
    expect(rows[1].coverHeight).toBe(Math.round(CARD_WIDTH * 1.5));
    expect(rows[2].column).toBe(0);
    expect(rows[2].coverHeight).toBe(Math.round(CARD_WIDTH * 0.75));
    expect(rows[3].column).toBe(1);
    expect(rows[3].titleLines).toBe(2);
    // 累计高度等于各卡片高度之和
    const leftSum = result.left.reduce((s, c) => s + c.estimatedHeight, 0);
    const rightSum = result.right.reduce((s, c) => s + c.estimatedHeight, 0);
    expect(result.leftHeight).toBe(leftSum);
    expect(result.rightHeight).toBe(rightSum);
  });

  it('每一对卡片之间的累计高度差都不超过当时最高卡片高度（逐步不变量）', () => {
    let left = 0;
    let right = 0;
    let maxSeen = 0;
    for (const card of assignColumns(TEN_ITEMS, CARD_WIDTH).cards) {
      if (card.column === 0) left += card.estimatedHeight;
      else right += card.estimatedHeight;
      maxSeen = Math.max(maxSeen, card.estimatedHeight);
      expect(Math.abs(left - right)).toBeLessThanOrEqual(maxSeen);
    }
  });

  it('isBalanced 对 10 条数据返回 true', () => {
    expect(isBalanced(TEN_ITEMS, CARD_WIDTH)).toBe(true);
  });
});

describe('验收标准 2 · 追加数据后前面卡片位置不变', () => {
  const PAGE_SIZE = 10;

  it('追加第二页后第一页 10 张卡片的列归属与高度完全不变', () => {
    const page2 = TEN_ITEMS.map((_item, i) =>
      makeItem({
        id: `page2-${i}`,
        title: `第二页活动 ${i}`,
        cover_w: 600,
        cover_h: 600 + i * 30,
      }),
    );
    const all = TEN_ITEMS.concat(page2);

    const headOnly = assignColumns(TEN_ITEMS, CARD_WIDTH);
    const full = assignColumns(all, CARD_WIDTH);

    expect(headOnly.cards).toHaveLength(PAGE_SIZE);
    expect(full.cards).toHaveLength(PAGE_SIZE + page2.length);

    for (let i = 0; i < PAGE_SIZE; i += 1) {
      expect(full.cards[i].column).toBe(headOnly.cards[i].column);
      expect(full.cards[i].estimatedHeight).toBe(headOnly.cards[i].estimatedHeight);
      expect(full.cards[i].coverHeight).toBe(headOnly.cards[i].coverHeight);
      expect(full.cards[i].titleLines).toBe(headOnly.cards[i].titleLines);
      expect(full.cards[i].item.id).toBe(headOnly.cards[i].item.id);
    }
  });

  it('isAppendStable 对多组追加规模都成立', () => {
    const page2 = TEN_ITEMS.map((_item, i) =>
      makeItem({ id: `p2-${i}`, title: `追加 ${i}`, cover_w: 600, cover_h: 480 + i * 60 }),
    );
    const all = TEN_ITEMS.concat(page2);
    for (const size of [1, 5, 10, 15, 20]) {
      expect(isAppendStable(all, size, CARD_WIDTH)).toBe(true);
    }
  });

  it('每列内部的纵向顺序不因追加而改变', () => {
    const page2 = TEN_ITEMS.map((_item, i) => makeItem({ id: `p2-${i}`, cover_w: 600, cover_h: 500 }));
    const head = assignColumns(TEN_ITEMS, CARD_WIDTH);
    const full = assignColumns(TEN_ITEMS.concat(page2), CARD_WIDTH);
    expect(full.left.slice(0, head.left.length).map((c) => c.item.id)).toEqual(
      head.left.map((c) => c.item.id),
    );
    expect(full.right.slice(0, head.right.length).map((c) => c.item.id)).toEqual(
      head.right.map((c) => c.item.id),
    );
  });
});

describe('空列表与异常输入', () => {
  it('空列表不崩，返回空结果', () => {
    const result = assignColumns([], CARD_WIDTH);
    expect(result.cards).toHaveLength(0);
    expect(result.left).toHaveLength(0);
    expect(result.right).toHaveLength(0);
    expect(result.leftHeight).toBe(0);
    expect(result.rightHeight).toBe(0);
    expect(columnHeightDiff(result)).toBe(0);
    expect(maxCardHeight(result)).toBe(0);
    expect(isBalanced([], CARD_WIDTH)).toBe(true);
  });

  it('非数组输入按空列表处理', () => {
    const result = assignColumns(undefined as unknown as EventItem[], CARD_WIDTH);
    expect(result.cards).toHaveLength(0);
  });

  it('字段缺失的脏数据不抛异常', () => {
    const dirty = [
      { id: 'x' } as unknown as EventItem,
      { id: 'y', title: '标题', cover_w: 0, cover_h: 0 } as unknown as EventItem,
      null as unknown as EventItem,
    ];
    const result = assignColumns(dirty, CARD_WIDTH);
    expect(result.cards).toHaveLength(3);
    expect(isBalanced(dirty, CARD_WIDTH)).toBe(true);
  });
});

describe('组件状态', () => {
  it('buildLayoutState 给出左右两列与高度差', () => {
    const state = buildLayoutState(TEN_ITEMS, SCREEN_WIDTH);
    expect(state.cardWidth).toBe(CARD_WIDTH);
    expect(state.leftCards.length + state.rightCards.length).toBe(10);
    expect(state.heightDiff).toBe(columnHeightDiff(assignColumns(TEN_ITEMS, CARD_WIDTH)));
  });

  it('buildLayoutState 对空列表给出空列', () => {
    const state = buildLayoutState([], SCREEN_WIDTH);
    expect(state.leftCards).toHaveLength(0);
    expect(state.rightCards).toHaveLength(0);
    expect(state.heightDiff).toBe(0);
  });
});

describe('展示文案', () => {
  it('开始时间格式为「M 月 D 日 周X HH:mm」', () => {
    expect(formatStartAt('2026-12-08T14:30:00+08:00')).toBe('12 月 8 日 周二 14:30');
    expect(formatStartAt('2026-01-01T09:05:00+08:00')).toBe('1 月 1 日 周四 09:05');
    expect(formatStartAt('')).toBe('');
    expect(formatStartAt('not-a-date')).toBe('');
  });

  it('remaining ≤ 5 显示「仅剩 N 席」，其余不显示', () => {
    expect(shouldShowRemaining(5)).toBe(true);
    expect(shouldShowRemaining(4)).toBe(true);
    expect(shouldShowRemaining(0)).toBe(true);
    expect(shouldShowRemaining(6)).toBe(false);
    expect(shouldShowRemaining(30)).toBe(false);
    expect(formatRemaining(3)).toBe('仅剩 3 席');
    expect(formatRemaining(30)).toBe('');
  });

  it('闭门会与会员专享角标判定', () => {
    expect(isClosedDoor(makeItem({ access_level: '闭门会' }))).toBe(true);
    expect(isClosedDoor(makeItem({ event_type: '闭门会' }))).toBe(true);
    expect(isClosedDoor(makeItem({ access_level: '公开活动', event_type: '公开课' }))).toBe(false);
    expect(isMemberOnly(makeItem({ access_level: '会员专享' }))).toBe(true);
    expect(isMemberOnly(makeItem({ event_type: '会员专享' }))).toBe(true);
    expect(isMemberOnly(makeItem({ access_level: '公开活动', event_type: '公开课' }))).toBe(false);
  });
});
