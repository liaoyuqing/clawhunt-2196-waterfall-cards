import {
  EventItem,
  PlacedCard,
  formatRemaining,
  formatStartAt,
  isClosedDoor,
  isMemberOnly,
} from '../../utils/waterfall-layout';

/**
 * 活动卡片子组件 components/event-card
 *
 * 卡片内容（需求原文）：封面（懒加载，失败显示占位图）、类型标签、闭门会 / 会员专享角标、
 * 最多两行标题（超出省略）、开始时间（M 月 D 日 周X HH:mm）、空间名、剩余名额提示
 * （remaining ≤ 5 显示「仅剩 N 席」）、locked=true 时显示锁形图标。
 *
 * 封面高度由父组件（event-waterfall）通过 layout 字段传进来，本组件不重复计算分列规则。
 */
Component({
  properties: {
    /** 分配结果条目：包含 item、coverHeight、titleLines 等。 */
    layout: {
      type: Object,
      value: null,
    },
    /** 封面加载失败时展示的占位图路径。 */
    placeholder: {
      type: String,
      value: '/assets/covers/placeholder.png',
    },
  },

  data: {
    /** 活动 id，点击时透传给上层。 */
    itemId: '',
    /** 卡片标题。 */
    title: '',
    /** 封面地址。 */
    coverUrl: '',
    /** 封面展示高度，单位 rpx。 */
    coverHeight: 0,
    /** 类型标签文案。 */
    typeText: '',
    /** 是否显示闭门会角标。 */
    showClosedDoor: false,
    /** 是否显示会员专享角标。 */
    showMemberOnly: false,
    /** 是否显示锁形图标。 */
    showLock: false,
    /** 格式化后的开始时间。 */
    startAtText: '',
    /** 空间名称。 */
    venueName: '',
    /** 剩余名额提示文案；为空串表示不显示。 */
    remainingText: '',
    /** 角标文案（badge 字段）。 */
    badgeText: '',
    /** 封面图是否加载失败（用于日志与自动化断言）。 */
    coverFailed: false,
  },

  observers: {
    layout: function onLayout(layout: PlacedCard) {
      const item: EventItem = layout?.item;
      if (!item) return;
      this.setData({
        itemId: item.id,
        title: item.title,
        coverUrl: item.cover_url,
        coverHeight: layout.coverHeight,
        typeText: item.event_type || item.access_level || '',
        showClosedDoor: isClosedDoor(item),
        showMemberOnly: isMemberOnly(item),
        showLock: !!item.locked,
        startAtText: formatStartAt(item.start_at),
        venueName: item.venue_name,
        remainingText: formatRemaining(item.remaining),
        badgeText: item.badge || '',
        coverFailed: false,
      });
    },
  },

  methods: {
    /**
     * 封面加载失败：记录失败状态（占位图由 wxml 的 error 插槽渲染）。
     *
     * @param e t-image 的 error 事件
     */
    onCoverError(e: WechatMiniprogram.BaseEvent) {
      if (this.data.coverFailed) return;
      this.setData({ coverFailed: true });
      const detail = (e as unknown as { detail?: { errMsg?: string } })?.detail;
      console.warn('[event-card] 封面加载失败，已显示占位图', detail?.errMsg ?? '');
    },

    /**
     * 卡片点击：向父组件派发 tap 事件并带出 id。
     */
    onTap() {
      this.triggerEvent('tap', { id: this.data.itemId });
    },
  },
});

export {};
