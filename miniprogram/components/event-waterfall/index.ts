import { EventItem, buildLayoutState } from '../../utils/waterfall-layout';

/**
 * 双列瀑布流容器组件 components/event-waterfall
 *
 * 职责：把 items 按「逐条放入当前累计高度更低的一列」的规则分配到左右两列，并把结果交给
 * 子组件 event-card 渲染。所有高度估算与分列规则都在 utils/waterfall-layout.ts 里，
 * 本组件只做数据搬运与事件透传，不重复实现算法。
 *
 * 布局规则（需求原文）：
 * - 两列，列间距 16rpx，卡片宽度 =（屏幕宽 − 48rpx）/ 2；
 * - 追加数据时逐条放入当前累计高度更低的一列；
 * - 已渲染卡片的位置不因追加而改变（由纯逻辑层的前缀稳定性保证）。
 */
Component({
  properties: {
    /** 活动列表，字段与 GET /api/mini/events 的返回一致。 */
    items: {
      type: Array,
      value: [],
    },
    /** 是否处于加载中（首屏骨架态）。 */
    loading: {
      type: Boolean,
      value: false,
    },
    /** 是否已加载完最后一批数据（触底后不再追加）。 */
    finished: {
      type: Boolean,
      value: false,
    },
    /** 屏幕宽度，单位 rpx；不传时用 750（设计稿基准）。 */
    screenWidth: {
      type: Number,
      value: 750,
    },
  },

  data: {
    /** 左列渲染数据。 */
    leftCards: [] as unknown[],
    /** 右列渲染数据。 */
    rightCards: [] as unknown[],
    /** 卡片宽度，单位 rpx。 */
    cardWidth: 0,
    /** 左右两列累计高度差，单位 rpx；供调试与测试观察平衡效果。 */
    heightDiff: 0,
  },

  observers: {
    /** items 变化（含追加第二页）时重新分配。 */
    items: function onItemsChanged(items: EventItem[]) {
      this.applyLayout(items);
    },
    /** 屏幕宽度变化时重新分配。 */
    screenWidth: function onScreenWidthChanged() {
      this.applyLayout(this.data.items as EventItem[]);
    },
  },

  lifetimes: {
    attached() {
      this.applyLayout(this.data.items as EventItem[]);
    },
  },

  methods: {
    /**
     * 重新计算左右列分配并写入 data。
     *
     * @param items 活动列表
     */
    applyLayout(items: EventItem[]) {
      const state = buildLayoutState(items, Number(this.data.screenWidth) || 750);
      this.setData({
        leftCards: state.leftCards,
        rightCards: state.rightCards,
        cardWidth: state.cardWidth,
        heightDiff: state.heightDiff,
      });
    },

    /**
     * 卡片点击：把 id 透传给外层的 tap 事件。
     *
     * @param e 子组件派发的自定义事件
     */
    onCardTap(e: WechatMiniprogram.CustomEvent<{ id: string }>) {
      this.triggerEvent('tap', { id: e.detail?.id });
    },
  },
});

export {};
