import { EventItem } from '../../utils/waterfall-layout';
import { createMockEvents } from '../../utils/mock-events';

/**
 * 示例页 pages/event-waterfall-demo
 *
 * 展示 30 条 mock 活动卡片，支持：
 * - 触底追加第二页数据（验证「追加后第一页卡片位置不变」）；
 * - 骨架加载态（loading=true）；
 * - 触底结束态（finished=true）；
 * - 点击卡片打印事件 id。
 */
Page({
  data: {
    /** 活动列表。 */
    items: [] as EventItem[],
    /** 是否加载中。 */
    loading: false,
    /** 是否已加载完最后一批。 */
    finished: false,
    /** 页面副标题，显示当前条数与列高差。 */
    summary: '',
    /** 最近一次点击的卡片 id。 */
    lastTapId: '',
  },

  onLoad() {
    this.setData({ loading: true });
    // 模拟接口返回：首屏 12 条。
    setTimeout(() => {
      const all = createMockEvents();
      const first = all.slice(0, 12);
      this.setData({ items: first, loading: false, finished: false });
      this.updateSummary();
    }, 300);
  },

  /** 触底：追加第二页数据。 */
  onReachBottom() {
    if (this.data.loading || this.data.finished) return;
    this.setData({ loading: true });
    setTimeout(() => {
      const all = createMockEvents();
      const appended = all.slice(this.data.items.length);
      if (appended.length === 0) {
        this.setData({ loading: false, finished: true });
        this.updateSummary();
        return;
      }
      this.setData({
        items: this.data.items.concat(appended),
        loading: false,
      });
      this.updateSummary();
    }, 300);
  },

  /**
   * 卡片点击：记录 id（需求要求 tap 事件带出 id）。
   *
   * @param e 自定义事件
   */
  onEventTap(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
    const id = e.detail?.id ?? '';
    this.setData({ lastTapId: id });
    wx.showToast({ title: `打开活动 ${id}`, icon: 'none' });
  },

  /** 更新摘要文案。 */
  updateSummary() {
    const count = this.data.items.length;
    this.setData({ summary: `共 ${count} 条活动 · 点击卡片可查看事件 id` });
  },
});

export {};
