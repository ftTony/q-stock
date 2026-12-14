/** Symbol-page tutorial center: illustrated lessons, later swappable to video. */

export type TutorialAction =
  | "drawing"
  | "drawingEdit"
  | "indicators"
  | "customIndicator"
  | "ai"
  | "plan"
  | "optionsChain"
  | "optionsTool"
  | "period"
  | "watchlist"
  | "screener"
  | "none";

export type TutorialFigureId =
  | "quote-bar"
  | "chart-period"
  | "drawing-toolbar"
  | "drawing-edit"
  | "indicator-library"
  | "custom-indicator"
  | "ai-panel"
  | "strategy-lab"
  | "option-chain"
  | "options-tool";

export type TutorialStep = {
  title: string;
  body: string;
  /** Optional in-page pointer so the reader can try while reading. */
  tip?: string;
};

export type TutorialLesson = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  figure: TutorialFigureId;
  figureCaption: string;
  steps: TutorialStep[];
  /** Where a default-hidden / easy-to-miss entry actually lives. */
  hiddenHint?: string;
  /** Close the drawer and jump into the real feature. */
  action: TutorialAction;
  /** Reserved: when set, the panel renders <video> instead of illustrated steps. */
  videoUrl?: string;
};

export type TutorialGroup = {
  id: string;
  title: string;
  lessons: TutorialLesson[];
};

/** Restore point so 「动手试试」 returns to the same lesson and step. */
export type TutorialResume = { lessonId: string; stepIndex: number };

export type TutorialUi = {
  centerTitle: string;
  tabTutorial: string;
  progress: (done: number, total: number) => string;
  progressHint: string;
  minutes: (n: number) => string;
  listHint: string;
  back: string;
  lessonStep: (index: number, total: number) => string;
  markDone: string;
  replay: string;
  tryIt: string;
  /** Shown under the buttons: the drawer closes temporarily and comes back. */
  tryItNote: string;
  prevStep: string;
  nextStep: string;
  nextLesson: string;
  doneTitle: string;
  doneBody: string;
  reset: string;
  allDone: string;
  videoSoon: string;
  hiddenTitle: string;
};

type Localized = { ui: TutorialUi; groups: TutorialGroup[] };

const ZH: Localized = {
  ui: {
    centerTitle: "教学中心",
    tabTutorial: "教程",
    progress: (done, total) => `已完成 ${done}/${total}`,
    progressHint: "按自己的节奏走，完成状态会保存在这台设备。",
    minutes: (n) => `${n} 分钟`,
    listHint: "点一课开始，边看边在右侧图表上动手。",
    back: "返回课表",
    lessonStep: (index, total) => `第 ${index} / ${total} 步`,
    markDone: "标为完成",
    replay: "重播",
    tryIt: "动手试试",
    tryItNote: "会暂时收起教程；指引结束后自动回到本课这一步。",
    prevStep: "上一步",
    nextStep: "下一步",
    nextLesson: "下一课",
    doneTitle: "本课已完成",
    doneBody: "可以在图表上动手试一遍，也可以直接学下一课。",
    reset: "重置进度",
    allDone: "全部课程已完成，去图表上把这些动作连起来做一遍。",
    videoSoon: "图文教程 · 视频版后续上线",
    hiddenTitle: "找不到入口？",
  },
  groups: [
    {
      id: "basics",
      title: "看盘基础",
      lessons: [
        {
          id: "start",
          title: "认识个股页",
          summary: "报价条、主 Tab、图表与右侧栏各自管什么",
          minutes: 4,
          figure: "quote-bar",
          figureCaption: "报价条：代码与现价在左，实时状态、教程、计划、交易、分享在右",
          action: "watchlist",
          hiddenHint:
            "最右图标栏（选股器、交易、新闻公告、评论、AI 问股）在窄屏会收起，点栏上的展开箭头即可打开；「AI 问股」按快捷键 i 也能直接唤起。自选从左侧导航进入，图标显示为「行情」而非「自选」。",
          steps: [
            {
              title: "先看报价条",
              body: "顶部一行从左到右是代码、公司名、最新价与涨跌，紧跟着实时状态圆点；美股盘前 / 盘后会带一个小标签。右侧依次是教程、计划（绑定规则后会显示规则名）、交易下拉和分享。",
              tip: "「教程」就是你现在打开的入口；「交易」是下拉菜单，不是直接下单。",
            },
            {
              title: "认主 Tab",
              body: "报价条下方的主 Tab 依次是图表、衍生品、新闻、基本面、公告；指数标的还会多一个成份股 Tab。这些切换的是图表下方的深度信息区，不会换掉上面的 K 线。",
            },
            {
              title: "中间是 K 线主区",
              body: "图表上方是周期与工具条（周期、盘前盘后、样式、指标、截图全屏、设置），下方接主 Tab 的内容。要看期权链，点的是「衍生品」Tab，不是图表工具条。",
            },
            {
              title: "最右是工具图标栏",
              body: "竖排图标从上到下是选股器、交易、新闻公告、评论、AI 问股，底部是展开 / 收起右栏的箭头。桌面窄窗口下这一栏会折叠，点箭头展开。",
              tip: "「AI 问股」也可以直接按快捷键 i 唤起，不必点图标。",
            },
            {
              title: "右侧主栏是纪律区",
              body: "右边的主栏用 Tab 分成行情、计划、复盘：行情看盘口与相关标的，计划写规则与绑定，复盘看历史记录。先看结构，再写计划，最后才考虑工具与 AI —— 顺序反了容易被叙事带着走。",
            },
            {
              title: "手机上换一种排法",
              body: "手机把内容改成上下堆叠：主 Tab 移到图表下方，底栏放交易、计划·复盘、加自选、AI 问股和设置价格提醒。search 也从桌面顶栏挪到了手机报价条。",
            },
          ],
        },
        {
          id: "period",
          title: "切换周期与图表样式",
          summary: "分时 / 分钟 / 日周月季年、10 种 K 线样式与复权",
          minutes: 4,
          figure: "chart-period",
          figureCaption: "图表工具条：周期、盘前盘后、样式、指标、截图全屏、设置",
          action: "period",
          hiddenHint:
            "图表中间的悬浮控制条（缩小 / 放大 / 左移 / 右移 / 重置）默认关闭，要到图表设置里打开「显示图表控制条」；复权只影响日线及以上，分时和分钟线没有复权选项。窗口太窄时工具条会横向滚动。",
          steps: [
            {
              title: "选周期",
              body: "工具条最左边是周期组：分时、1 分、5 分、日、周、月、季、年。常用周期有快捷键 —— 分时 3、1 分 1、5 分 2、日线 D、周线 Shift+W、月线 4；季线和年线没有默认快捷键，直接点选。切周期只换聚合口径，不会删掉你已画的线和已加的指标。",
            },
            {
              title: "换 K 线样式",
              body: "样式菜单分三组共十种：K 线（实心阳线、空心阳线、平均 K 线）、线/面积（折线、带标记线、面积图、基准线）、棒形（美国线、高-低、柱状）。默认日线及以上用实心阳线，分时用面积图。想看均线趋势可切折线或平均 K 线，想看涨跌分布用柱状。",
            },
            {
              title: "设复权口径",
              body: "在图表设置里选前复权、后复权或不复权，默认是前复权，且只对日线及以上生效。除权除息前后的形态会因为口径不同而变形，比较历史走势或画趋势线前先统一口径。",
            },
            {
              title: "打开视图控制条",
              body: "图表中间的悬浮控制条提供缩小、放大、左移、右移、重置五个动作，默认关闭。到图表设置里勾选「显示图表控制条」才会出现；触屏和平板也可以直接双指缩放、拖动。",
              tip: "之前叫「显示视图控制条」，现在的设置项名是「显示图表控制条」。",
            },
            {
              title: "其它常用设置",
              body: "同一个设置面板里还能开关买卖打点、公司事件标记、水印、MA 均线和盘前盘后显示。默认是买卖打点、公司事件、水印、MA 开启，盘前盘后关闭。画线工具不在这里开关，走顶部能力条的画笔按钮。",
            },
            {
              title: "设置会记住",
              body: "图表偏好统一保存在本机的 `qstock.chartSettings.v2`（会从旧版 v1 自动迁移），换标的后仍然生效。想让画线工具条常驻，点顶部能力条的画笔图标或按 Shift+D。",
            },
          ],
        },
      ],
    },
    {
      id: "drawing",
      title: "画线工具",
      lessons: [
        {
          id: "drawing-basic",
          title: "画线工具使用",
          summary: "打开竖排工具条，从趋势、形状、标注与测量工具里落笔",
          minutes: 5,
          figure: "drawing-toolbar",
          figureCaption: "左侧竖排工具条：拖动、磁吸、连续画，以及趋势 / 斐波那契 / 画笔与形状 / 文字标注 / 测量五组",
          action: "drawing",
          hiddenHint:
            "画线工具条默认关闭：点顶部能力条第 2 个画笔按钮（提示为「显示/隐藏画线工具 (⇧D)」），或按 Shift+D。工具按五组折叠，要先点分组名才展开二级工具；本页没有撤销 / 重做，画错只能选中后删除。",
          steps: [
            {
              title: "先打开工具条",
              body: "顶部能力条第 2 个画笔按钮控制画线工具条，默认关闭以免挡住 K 线。点它或按 Shift+D，图表左侧出现一条竖排工具条，按钮会变成按下状态。",
              tip: "点本课的「动手试试」会自动打开工具条并带你回到图表。",
            },
            {
              title: "认清五组工具",
              body: "工具按五组折叠，点分组名展开二级工具：趋势 12 项（线段 / 射线 / 直线 / 水平线 / 水平射线 / 水平线段 / 垂直线 / 垂直射线 / 垂直线段 / 平行线 / 价格线 / 价格通道）；斐波那契 4 项（回调 / 扩展 / 扇形 / 时区）；画笔与形状 9 项（刷线 / 矩形 / 箭头 / 荧光笔 / 上下箭头 / 椭圆 / 三角 / 多段线）；文字标注 6 项（文字 / 价格标签 / 标注 / 便签 / 路标 / 日志交易）；测量 2 项（日期与价格范围 / 锚定 VWAP）。",
            },
            {
              title: "选工具再落点",
              body: "大多数工具按需要的点数落笔：线段、趋势射线、斐波那契回调、价格通道和日期与价格范围要两个点，落完第二点成形；锚定 VWAP 单击锚点即可，曲线自动延伸到最新 K；矩形、椭圆、平行线这类多点工具可以继续落点，双击可提前结束。刷线和荧光笔不一样 —— 按住鼠标拖动、松开才结束，适合随手涂出一段区间。",
              tip: "工具条最上方的「拖动」是选择模式，切回它才能点选已画好的图形。",
            },
            {
              title: "磁吸与连续画",
              body: "工具条上有两个开关：磁吸让端点弱吸附到附近的开盘 / 最高 / 最低 / 收盘价，灵敏度固定；连续画让画完一笔后仍停留在同一工具，方便一次铺多条线。两者默认都关闭，文字标注类不支持连续画。开关状态会写进图表设置。",
              tip: "画关键价位时打开磁吸，端点会精确落在 K 线的高低点上。",
            },
            {
              title: "画线是标记，不是预测",
              body: "先把你关心的价位、区间和形态标出来，再让价格自己走过来验证。趋势线要选两个有意义的高低点，水平线标的是已经发生过成交的价位 —— 它们的作用是让你在价格到位时有动作可依，而不是提前给方向下结论。",
            },
          ],
        },
        {
          id: "drawing-edit",
          title: "编辑、锁定与清除画线",
          summary: "用样式条改色改字、锁定防误拖、单删与清除",
          minutes: 4,
          figure: "drawing-edit",
          figureCaption: "选中画线后浮动样式条：拖动、描边色、填充色、线宽 / 字号、改文字、锁定、删除",
          action: "drawingEdit",
          hiddenHint:
            "样式条是浮动层，只在切回「拖动」模式并点选图形后出现，平时隐藏；文字框也是浮层，双点文字图形才能编辑。本页没有撤销 / 重做，删除前想清楚。",
          steps: [
            {
              title: "切回拖动再点选",
              body: "画完先把工具切回工具条最上方的「拖动」，再点一下线段或图形即可选中，图表上方会浮出样式条。刚画完时还停在绘图工具上，直接点是选不中的。",
              tip: "样式条和文字编辑框都是浮层，不占图表空间，未选中任何图形时看不到。",
            },
            {
              title: "用样式条改样式",
              body: "样式条从左到右是：拖动、描边颜色、填充颜色、字号文字类 / 线宽非文字、改文字、锁定 / 解锁、删除。线宽有 1–4 档、实线虚线可选，默认描边色是蓝色 `#2962FF`、线宽 1、字号 12、实线。填充色只在便签、路标、日志交易、标注这类图形上出现。",
            },
            {
              title: "改文字和填充",
              body: "文字、价格标签、便签、路标这类标注，点样式条的改文字会浮出输入框，输入后回车确认；字号也在样式条里调。给重要价位写一句「为什么画这里」，日后复盘比一条光秃秃的线有用得多。",
            },
            {
              title: "锁定防误拖",
              body: "常用的关键价位建议点锁定图标，之后平移、缩放图表都不会把它拖歪。锁定后样式条会变成解锁状态，需要调整时先解锁。",
            },
            {
              title: "单删、右键与清除",
              body: "样式条里的删除只移除当前选中这条；在图形上右键也能找到「移除画线」。工具条底部的「清除画线」会清掉整张图上你画过的所有内容，快捷键是 Mod+Backspace（Mac 为 ⌘+Backspace）。清除前先确认这些线是否已经写进交易计划。",
              tip: "本页没有撤销 / 重做 —— 清除无法一键找回，重要图形建议先记进计划或截图。",
            },
          ],
        },
      ],
    },
    {
      id: "indicators",
      title: "指标使用",
      lessons: [
        {
          id: "indicator-basic",
          title: "添加指标与开关",
          summary: "从指标库叠加、收藏、搜索与管理 chip",
          minutes: 5,
          figure: "indicator-library",
          figureCaption: "指标库：收藏 / 趋势 / 动量 / 波动 / 成交量与资金流 / 自定义六类，点条目即叠加",
          action: "indicators",
          hiddenHint:
            "指标库入口是图表工具条上写着「更多」的按钮（悬停提示「指标库」），只在宽屏显示，窄窗口要用本课「动手试试」或先展开工具条。已启用指标显示为工具条 chip，点 chip 只能开 / 关，没有改参数、拖排序的操作。",
          steps: [
            {
              title: "打开指标库",
              body: "图表工具条上那个写着「更多」的按钮就是指标库入口，悬停会提示「指标库」，仅在宽屏显示。没有打开指标库的全局快捷键；点本课「动手试试」也能直接打开。",
            },
            {
              title: "按分类浏览或用键盘",
              body: "库左侧分六类：收藏、趋势、动量、波动、成交量与资金流、自定义，合计 85 个指标。库内支持键盘：↑↓ 浏览、Enter 添加、F 收藏、/ 进入搜索、Esc 关闭。搜索框可按名称或缩写匹配。",
            },
            {
              title: "收藏常用指标",
              body: "在指标行尾点星标，或进详情点「收藏」，也能按 F。收藏存在本机 `qstock.indicatorFavorites.v1`，不用登录就能用；登录后会经接口做云同步，未登录或同步失败时只保留本地数据。",
            },
            {
              title: "叠加与开关",
              body: "点一条即加到图表：像 MA、布林这类画在 K 线上（主图），MACD、RSI、成交量这类在下方独立窗格（副图）。成交量 VOL 默认常驻、不可关闭。同时启用的指标上限是 8 个，工具条上的 chip 点一下开、再点一下关。",
              tip: "内置指标用各自默认参数（MA 7/25/99、MACD 12/26/9、RSI 6/12/24、BOLL 20/2），当前版本没有改参数的界面。",
            },
            {
              title: "一屏别堆满",
              body: "指标是回答某个问题的，不是越多越准。先想清楚要看趋势、动量、波动还是量能，再决定加哪一条；用完就关掉，主路径才不会被糊住。想按自己的想法算一条线，用下一课的自定义脚本。",
            },
          ],
        },
        {
          id: "custom-indicator",
          title: "自定义指标脚本",
          summary: "用 TypeScript 写 calc(bars, api)，画自己的线",
          minutes: 6,
          figure: "custom-indicator",
          figureCaption: "自定义指标：指标库左侧「自定义」进入、源码编辑、位置主图/副图、校验并保存",
          action: "customIndicator",
          hiddenHint:
            "「自定义」是指标库左侧导航的一项，不是顶部 Tab：先打开指标库再点它。语言下拉虽有 TypeScript / Python 两项，但 Python 标注「即将支持」且无法校验、无法添加，当前只能写 TS。",
          steps: [
            {
              title: "从指标库进入自定义",
              body: "先打开指标库（工具条「更多」按钮），再点左侧导航的「自定义」。这里能新建脚本、填名称与短标签，并用「位置」下拉选主图或副图 —— 这个下拉会覆盖脚本里 meta 的窗格声明。",
            },
            {
              title: "写 calc(bars, api)",
              body: "脚本核心是 calc(bars, api)：遍历每根 K 线，返回一行数值。api 提供 close / open / high / low / volume / hl2 / hlc3 取价，sma / ema / highest / lowest / change / roc / atr 做计算，还有 lines 画线、len 取长度（len 已废弃）。用 meta.figures 声明每条线的 key、标题与类型（默认是 line）。",
              tip: "脚本在主线程同步执行有 200ms 软预算，别在 calc 里做重循环或网络请求。",
            },
            {
              title: "选主图还是副图",
              body: "编辑器的「位置」下拉决定脚本画在 K 线主图还是下方副图，优先级高于脚本内的 meta 声明。主图适合叠加均线、通道这类和价格同量纲的线；副图适合震荡指标、能量类指标，避免和 K 线挤在一起。",
            },
            {
              title: "校验并保存",
              body: "按钮实际叫「校验并保存」：先由 Worker 校验语法与返回值，错误会以红字显示在源码框下方，通过后才保存。校验和重计算都走 Worker，超时上限 4 秒，结果按脚本与 K 线指纹缓存，失败时回退主线程。",
            },
            {
              title: "像内置指标一样开关",
              body: "保存后脚本出现在自定义列表里，可用「加到图表 / 从图表移除」开关；图表工具条也会多出一个 chip。加上图表的自定义指标同样计入 8 个并发上限。",
              tip: "Python 目前显示「即将支持」，语言下拉选它后校验和添加都是禁用的 —— 能实际执行的只有 TypeScript。",
            },
          ],
        },
      ],
    },
    {
      id: "ai",
      title: "AI 使用",
      lessons: [
        {
          id: "ai-analysis",
          title: "AI 问股：读图与追问",
          summary: "让 AI 读当前图表、看关键价位，再连续追问",
          minutes: 4,
          figure: "ai-panel",
          figureCaption: "AI 面板：开始读图、结构 / 关键价位 / 什么会改变判断、问 AI 与会话记录",
          action: "ai",
          hiddenHint:
            "AI 入口是最右竖排图标栏的「AI 问股」，也可按快捷键 i 直接唤起。桌面以右侧抽屉弹出，分屏布局是底部「AI」Tab，手机底栏也有 AI 图标；若图标栏收起，先点箭头展开。报价条本身没有 AI 按钮。",
          steps: [
            {
              title: "打开 AI 问股",
              body: "最右图标栏点「AI 问股」，或直接按快捷键 i。桌面从右侧开抽屉，分屏布局切到底部「AI」Tab，手机点底栏 AI 图标也开抽屉。三种形态共享同一份会话记录。",
            },
            {
              title: "先让它读图",
              body: "读图区有「开始读图 / 重新读图 / 清除结果」三个动作。跑完会按三部分输出：结构、关键价位、什么会改变判断。它读的是当前标的与周期，所以先切好周期再读。",
              tip: "没有「图表解读」「价值区」这类预设按钮，就是这三个读图动作加自由提问。",
            },
            {
              title: "用聊天追问",
              body: "下方「问 AI」输入框可以直接提问，占位示例是「例如：近期主要风险是什么？」。支持新对话、看历史和接着上一轮续问，会话会自动保存，下次进来还在。",
            },
            {
              title: "追问依据、回到图表核对",
              body: "对模糊的结论继续追问依据：是哪几个高低点、哪一段量能。AI 输出带有免责声明，只用于研究与复盘 —— 它给的关键价位要回到 K 线上自己核一遍再写进计划。",
            },
            {
              title: "留意剩余额度",
              body: "AI 面板顶部显示「AI 剩余 x/y 次」，设置里还有「AI 学习额度」入口。额度用完先别急着重问，把已经给出的结构整理进计划，往往比多问一轮更有用。",
            },
          ],
        },
        {
          id: "ai-strategy",
          title: "规则实验室：回放与参数",
          summary: "把想法写成条件，回放验证，再绑定计划",
          minutes: 6,
          figure: "strategy-lab",
          figureCaption: "规则实验室：入场 / 出场 / 仓位条件，回放看权益曲线、回撤与成交明细",
          action: "plan",
          hiddenHint:
            "规则实验室在右侧主栏「计划」里，点报价条「计划」打开面板，再点「打开规则实验室」。当前没有「AI 写策略」功能 —— 规则靠自己填；模板可以匿名看，但要复制、保存或跑回放需要登录。",
          steps: [
            {
              title: "进规则实验室",
              body: "点报价条「计划」打开右侧计划面板，再点「打开规则实验室」。这里没有 AI 自动写策略，规则由你自己选条件拼出来；未登录时可以看模板，但复制、保存和回放会被拦到登录。",
            },
            {
              title: "把想法写成条件",
              body: "入场支持均线交叉、突破新高、价格 vs 均线、持有 N 根 K 线；出场在上面几类之外还有止损百分比、止盈百分比和价格水平；仓位方式可选固定金额、风险百分比或固定股数。别一次堆太多条件，先跑通一条最简单的。",
            },
            {
              title: "回放看统计而不是单笔",
              body: "回放给出收益、最大回撤、交易次数、买入持有对比、权益曲线、胜率、夏普、卡玛和成交明细。注意回放不会在 K 线上逐个标出成交点，看的是整体统计和成交列表。样本有限时，一段漂亮曲线不能当结论。",
            },
            {
              title: "跑参数与多标的",
              body: "参数工具分「对比 / 参数 / 多标的」三块。选一个参数扫 2–5 档，点「跑参数」批量看结果；多标的用来验证同一套规则是不是只在一只票上碰巧成立。一致稳健比单点最优更值得信。",
            },
            {
              title: "绑定规则再交易",
              body: "调好后点「绑定规则」选择并保存到本机，再去交易 —— 订单里会带上策略标签，方便事后按规则归因。先在计划里写清楚「什么情况放弃」，用模拟单走一遍流程。执行率比收益率更能说明这套步骤有没有进流程。",
            },
          ],
        },
      ],
    },
    {
      id: "options",
      title: "期权",
      lessons: [
        {
          id: "option-chain",
          title: "期权链使用",
          summary: "选到期、读报价、加希腊字母列、拼策略看盈亏",
          minutes: 5,
          figure: "option-chain",
          figureCaption: "期权链：到期日连选、Call / Put 双栏、行权价居中，点合约打开策略抽屉",
          action: "optionsChain",
          hiddenHint:
            "期权链在报价栏「衍生品」Tab 下，主要是美股标的（港股改看权证板）。希腊字母列默认隐藏，点工具栏的齿轮「列表设置」勾选才会出现；表头不能点，加列只能走列表设置。",
          steps: [
            {
              title: "进入衍生品 Tab",
              body: "个股页下方 Tab 选「衍生品」，面板标题就是「期权链」。数据优先取 Longbridge、失败再走 Futu；链约缓存 2 分钟、摘要 1 分钟，页面会提示行情可能延迟。部分标的没有期权数据，列表为空时先换标的或到期日。",
              tip: "这里只做研究与推演，页面不提供期权下单。",
            },
            {
              title: "先选到期日",
              body: "顶部是一排可左右滑动的日期 chip，格式是「月/日（N 天）」，已过期的会标成「已经过期」。点一个日期，整张表按该到期日刷新。近月和远月要分开比较，别把不同到期日的价格混在一起看。",
            },
            {
              title: "读懂一行报价",
              body: "中间一列是行权价，左边 Call、右边 Put，Call 侧的列顺序与 Put 相反。默认列有买入价、卖出价、中间价、最新价、涨跌幅、成交量、未平仓数、隐含波动率。先看买卖价差和成交量，再看 IV —— 价差很宽或没成交的合约，理论价再漂亮也难成交。",
              tip: "Delta、Gamma、Theta 不是行情源直出，是本地按 Black–Scholes 算出的参考值。",
            },
            {
              title: "加列和筛选",
              body: "工具栏可切「全部 / 看涨 / 看跌」和「全部 / 价内 / 价外」。点齿轮「列表设置」能勾选 Delta、Gamma、Theta、盈亏平衡点、盈利概率、卖方回报率、标记价，还能设显示行数（全部 / 现价附近 20 / 40 / 60 档）与恢复默认。注意表头不能点，加列要走这里。",
              tip: "只想看平值附近就选「现价附近 20 档」，一屏不会被远期虚值合约刷满。",
            },
            {
              title: "点合约进策略抽屉",
              body: "点任意一行的 Call 或 Put，会把这条腿带进「期权策略工具」抽屉。抽屉里有九种模板：单腿期权、股票担保、垂直、跨式、宽跨式、日历、对角、领口、蝶式；可以加多腿，逐腿设方向、类型、行权价、数量与权利金，看净权利金。键盘上方向键移动选中行，Enter 打开。",
            },
            {
              title: "看盈亏和情景",
              body: "抽屉给出最大盈利、最大亏损、盈亏平衡点，以及到期日盈亏图和近月到期时点盈亏图（近月按内在价值，远月按剩余天数用 BS 估值）。−2σ / −1σ / 现价不变 / +1σ / +2σ 情景表按当前 IV 估算到期标的价与策略盈亏，另有概率锥和风险摘要。缺 IV 时情景用 30% 示意。",
              tip: "情景是「假设持有到期」的推演，不是预测；把失效条件写进计划，别让跨式悄悄活得比论点久。",
            },
            {
              title: "单张合约单独定价",
              body: "想核对一张合约的理论价，用抽屉里的「期权计算器」：可选美式（CRR 二叉树，允许提前行权）或欧式（Black–Scholes），改正股价格、IV、无风险利率和当日期，看理论价、距当前价格以及 Delta、Gamma、Theta、Vega、Rho。",
              tip: "和链上最新价对不上时，先查 IV、剩余天数与利率口径；结果按每张 100 股。",
            },
          ],
        },
        {
          id: "options-tool",
          title: "期权工具使用",
          summary: "在期权链里拼策略，看盈亏、风险与计算器",
          minutes: 4,
          figure: "options-tool",
          figureCaption: "期权策略工具抽屉：策略、盈亏图、风险摘要、±σ 情景与期权计算器",
          action: "optionsTool",
          hiddenHint:
            "这里的「期权工具」是个股页衍生品 / 期权链右上角的按钮，点开后是「期权策略工具」抽屉，不是顶部理财工具里的独立「期权估算」页。本课「动手试试」会自动切到衍生品 Tab 并打开抽屉。",
          steps: [
            {
              title: "打开期权工具抽屉",
              body: "切到个股页的「衍生品 / 期权链」Tab，点工具栏右上角的「期权工具」；本课「动手试试」会自动切过去并打开。抽屉标题是「期权策略工具」，副标题是当前标的与到期日，数据来自链上合约。",
              tip: "它和顶部导航「理财工具 → 期权估算」不是同一个页面：那个是手填假设的独立小工具，这里用的是真实链上合约。",
            },
            {
              title: "先定合约腿",
              body: "抽屉顶部先切「看涨 / 看跌」和行权价；也可以先在期权链里点任意一行，那条腿会被带进来。合约行情卡显示最新价、买卖价、IV 和本地计算的希腊字母，展开还能看最高、最低、成交量与未平仓数。",
            },
            {
              title: "选策略并改腿",
              body: "「盈亏工具」下有九种策略：单腿期权、股票担保、垂直策略、跨式策略、宽跨式、日历、对角、领口、蝶式。按策略会出现看涨 / 看跌、买方 / 卖方，日历和对角还要选远月到期；腿表里可以改方向、类型、行权价、张数与成交权利金。",
              tip: "先选一个简单的单腿或垂直策略跑通，再试跨式、领口这类多腿结构。",
            },
            {
              title: "读盈亏与风险摘要",
              body: "腿表下方会给出净权利金、最大盈利、最大亏损与盈亏平衡点；盈亏图横轴是到期标的价、纵轴是组合盈亏，并标出现价和打和点。先看最大亏损能不能接受，再看盈利空间。",
            },
            {
              title: "看情景与概率",
              body: "「风险摘要」用一句话说明最大亏损是有限还是无上限；「到期情景」给出 −2σ 到 +2σ 五档标的价与组合盈亏；「概率分析」按 IV 画出预期路径带并标出策略行权价。这些都是模型假设，不是成交结果。",
              tip: "卖出类策略尤其要看风险摘要：盈利可能只是收到的权利金，亏损却可能很大。",
            },
            {
              title: "用计算器核对，再写进计划",
              body: "抽屉底部的「期权计算器」可以改正股价格、IV、无风险利率和当日期，选美式（CRR 二叉树）或欧式（Black–Scholes），看理论价、距当前价格以及 Delta、Gamma、Theta、Vega、Rho。核对完用「写入交易计划」跳到计划面板，把失效条件写清楚。",
              tip: "理论价和链上最新价差得多时，先核对 IV、剩余天数与利率口径；结果按每张 100 股。",
            },
          ],
        },
      ],
    },
  ],
};

const EN: Localized = {
  ui: {
    centerTitle: "Learning center",
    tabTutorial: "Tutorial",
    progress: (done, total) => `${done}/${total} done`,
    progressHint: "Go at your own pace; progress is saved on this device.",
    minutes: (n) => `${n} min`,
    listHint: "Pick a lesson, then try it on the chart alongside.",
    back: "All lessons",
    lessonStep: (index, total) => `Step ${index} of ${total}`,
    markDone: "Mark complete",
    replay: "Replay",
    tryIt: "Try it",
    tryItNote: "The drawer closes temporarily and returns to this step afterwards.",
    prevStep: "Back",
    nextStep: "Next",
    nextLesson: "Next lesson",
    doneTitle: "Lesson complete",
    doneBody: "Try it on the chart, or move straight to the next lesson.",
    reset: "Reset progress",
    allDone: "All lessons done — now chain these actions together on the chart.",
    videoSoon: "Illustrated guide · video coming later",
    hiddenTitle: "Can't find the control?",
  },
  groups: [
    {
      id: "basics",
      title: "Chart basics",
      lessons: [
        {
          id: "start",
          title: "Know the symbol page",
          summary: "Quote bar, main tabs, chart and the right-side rail",
          minutes: 4,
          figure: "quote-bar",
          figureCaption: "Quote bar: ticker and price at left; feed status, tutorial, plan, trade, share at right",
          action: "watchlist",
          hiddenHint:
            "The far-right icon rail (screener, trade, news/announcements, comments, AI Ask) folds away on narrow screens — click its arrow to expand. 「AI Ask」 also opens with shortcut i. The watchlist is under the left nav and is labelled 「Markets」, not 「Watchlist」.",
          steps: [
            {
              title: "Read the quote bar",
              body: "The top row runs left to right: ticker, company name, last price and change, then a live-status dot; US pre/post sessions carry a small badge. On the right are Tutorial, Plan (shows the rule name once bound), a Trade dropdown and Share.",
              tip: "「Tutorial」 is the entry you are in now; 「Trade」 is a dropdown, not a direct order ticket."
            },
            {
              title: "Know the main tabs",
              body: "Below the quote bar the main tabs are Chart, Derivatives, News, Fundamentals and Announcements; index symbols add a Constituents tab. These switch the detail area below the chart — they do not replace the candles above."
            },
            {
              title: "The chart is the middle",
              body: "Above the candles is the toolbar (period, pre/post market, style, indicators, screenshot/fullscreen, settings), feeding into the main-tab content below. To see the options chain, click the 「Derivatives」 tab — not a chart-toolbar button."
            },
            {
              title: "The far-right icon rail",
              body: "The vertical icons are screener, trade, news/announcements, comments and AI Ask, with an expand/collapse arrow for the right rail at the bottom. On narrow desktops the rail folds away; click the arrow to open it.",
              tip: "「AI Ask」 also opens directly with shortcut i — no need to find the icon."
            },
            {
              title: "The right rail is for discipline",
              body: "The right rail's own tabs split into Markets, Plan and Review: Markets for the order book and related symbols, Plan for rules and bindings, Review for history. Structure first, then a plan, then tools and AI — reversing the order lets the narrative lead."
            },
            {
              title: "Mobile rearranges everything",
              body: "On mobile the content stacks vertically: main tabs move below the chart, and the bottom bar holds Trade, Plan·Review, Add to watchlist, AI Ask and Set price alert. Search moves from the desktop top bar to the mobile quote bar."
            },
          ],
        },
        {
          id: "period",
          title: "Periods and chart style",
          summary: "Intraday / minute / day-week-month-quarter-year, 10 candle styles and adjustment",
          minutes: 4,
          figure: "chart-period",
          figureCaption: "Chart toolbar: period, pre/post market, style, indicators, screenshot/fullscreen, settings",
          action: "period",
          hiddenHint:
            "The floating view-control bar (zoom out / zoom in / pan left / pan right / reset) is off by default — enable 「Show chart controls」 in chart settings. Adjustment applies only to daily and above; intraday and minute bars have no adjustment option. Narrow windows scroll the toolbar horizontally.",
          steps: [
            {
              title: "Pick a period",
              body: "The toolbar's leftmost group is the periods: intraday, 1-min, 5-min, day, week, month, quarter, year. Common ones have shortcuts — intraday 3, 1-min 1, 5-min 2, day D, week Shift+W, month 4; quarter and year have no default shortcut, so click them. Switching period changes aggregation only — your drawings and indicators stay put."
            },
            {
              title: "Change the candle style",
              body: "The style menu has ten types in three groups: candles (solid, hollow, Heikin-Ashi), line/area (line, line with markers, area, baseline), and bars (OHLC, high-low, column). Default is solid candle for daily+ and area for intraday. Use line or Heikin-Ashi to see trend, column to see the up/down distribution."
            },
            {
              title: "Set the adjustment basis",
              body: "In chart settings choose forward-adjusted, backward-adjusted or no adjustment; forward-adjusted is the default and applies only to daily and above. Price shape around ex-dividend dates differs by basis, so align it before comparing history or drawing trend lines."
            },
            {
              title: "Show the view controls",
              body: "The floating bar offers zoom out, zoom in, pan left, pan right and reset, but is off by default. Tick 「Show chart controls」 in chart settings to reveal it; on touch devices you can pinch and drag directly.",
              tip: "The old label was 「Show view controls」; the current setting is 「Show chart controls」."
            },
            {
              title: "Other common settings",
              body: "The same panel toggles trade markers, corporate-event markers, watermark, MA and pre/post market. By default trade markers, events, watermark and MA are on, pre/post off. Drawing tools are not toggled here — use the pen button in the top capability strip."
            },
            {
              title: "Settings persist",
              body: "Chart preferences are stored on this device in `qstock.chartSettings.v2` (auto-migrated from v1) and carry across symbols. To keep the drawing strip on, click the pen in the top capability strip or press Shift+D."
            },
          ],
        },
      ],
    },
    {
      id: "drawing",
      title: "Drawing tools",
      lessons: [
        {
          id: "drawing-basic",
          title: "Draw on the chart",
          summary: "Open the vertical strip and pick from 31 tools in four groups",
          minutes: 5,
          figure: "drawing-toolbar",
          figureCaption: "Left vertical strip: drag, magnet, continuous draw, and four groups — trend / Fibonacci / brush & shapes / text notes",
          action: "drawing",
          hiddenHint:
            "The drawing strip is off by default: click the 2nd pen button in the top capability strip (tooltip 「Show/hide drawing tools (⇧D)」) or press Shift+D. Tools are grouped — click a group name to expand its tools. There is no undo/redo on this page; a misdraw must be selected and deleted.",
          steps: [
            {
              title: "Open the strip",
              body: "The 2nd pen button in the top capability strip toggles the drawing strip, off by default so it never covers candles. Click it or press Shift+D; a vertical strip appears at the chart's left and the button shows a pressed state.",
              tip: "「Try it」 in this lesson opens the strip and returns you to the chart."
            },
            {
              title: "Know the four groups",
              body: "Tools are grouped; click a group name to expand: Trend 12 (segment / ray / line / horizontal / horizontal ray / horizontal segment / vertical / vertical ray / vertical segment / parallel / price line / price channel); Fibonacci 4 (retracement / extension / fan / time zone); Brush & shapes 9 (brush / rectangle / arrow / highlighter / up-down arrow / ellipse / triangle / polyline); Text notes 6 (text / price label / note / sticky note / signpost / trade log)."
            },
            {
              title: "Pick a tool, then place points",
              body: "Most tools take a set number of clicks: segment, trend ray, Fibonacci retracement and price channel take two points; multi-point tools like rectangle, ellipse and parallel line accept more points, and a double-click finishes early. Brush and highlighter are different — press, drag, release to end, handy for shading a range.",
              tip: "「Drag」 at the top of the strip is the selection mode — switch back to it to click an existing drawing."
            },
            {
              title: "Magnet and continuous mode",
              body: "Two toggles sit on the strip: Magnet weakly snaps endpoints to nearby open/high/low/close at a fixed sensitivity; Continuous keeps the same tool active after a stroke for drawing several lines at once. Both are off by default, and text-note tools do not support continuous mode. Toggle states are saved to chart settings.",
              tip: "Turn Magnet on when marking key levels so endpoints land exactly on candle highs and lows."
            },
            {
              title: "Drawings mark levels, not forecasts",
              body: "Mark the prices, ranges and shapes you care about, then let price come to them. A trend line should connect two meaningful highs or lows; a horizontal line marks a level where volume already traded. Their job is to give you an action when price arrives — not to call a direction in advance."
            },
          ],
        },
        {
          id: "drawing-edit",
          title: "Edit, lock and clear drawings",
          summary: "Restyle with the style bar, lock against drift, delete one or all",
          minutes: 4,
          figure: "drawing-edit",
          figureCaption: "Selecting a drawing opens a floating style bar: drag, stroke, fill, width / font size, edit text, lock, delete",
          action: "drawingEdit",
          hiddenHint:
            "The style bar is a floating layer that appears only after switching to Drag mode and selecting a shape; the text editor is also a floating layer — double-click a text shape to edit. There is no undo/redo here, so think before deleting.",
          steps: [
            {
              title: "Switch to Drag, then select",
              body: "After drawing, switch back to 「Drag」 at the top of the strip, then click a line or shape to select it; a floating style bar appears above the chart. Right after drawing you are still in the drawing tool, so a click will not select anything.",
              tip: "The style bar and text editor float over the chart — with nothing selected, they are invisible."
            },
            {
              title: "Restyle from the bar",
              body: "Left to right: drag, stroke color, fill color, font size for text / line width for others, edit text, lock/unlock, delete. Line width has 1–4 steps with solid or dashed; defaults are stroke blue `#2962FF`, width 1, font size 12, solid. Fill color only appears on callout/note/signpost/trade-log type shapes."
            },
            {
              title: "Edit text and fill",
              body: "For text, price label, sticky note and signpost, the edit-text button floats an input — type and press Enter to confirm; font size is on the bar. Writing a short 「why I drew this here」 on an important level is far more useful in review than a bare line."
            },
            {
              title: "Lock against drift",
              body: "Lock important levels so panning or zooming will not drag them off. Locking flips the bar to an unlock state; unlock first when you need to adjust."
            },
            {
              title: "Delete one, right-click, or clear",
              body: "Delete on the style bar removes only the selected item; right-clicking a shape also offers 「Remove drawing」. The strip's bottom 「Clear drawings」 clears everything you have drawn on the chart, shortcut Mod+Backspace (⌘+Backspace on Mac). Check your trading plan before clearing.",
              tip: "There is no undo/redo — a clear cannot be restored with one click; note key shapes in your plan or take a screenshot first."
            },
          ],
        },
      ],
    },
    {
      id: "indicators",
      title: "Indicators",
      lessons: [
        {
          id: "indicator-basic",
          title: "Add and toggle indicators",
          summary: "Overlay from the library, favorite, search and manage chips",
          minutes: 5,
          figure: "indicator-library",
          figureCaption: "Indicator library: Favorites / Trend / Momentum / Volatility / Volume & Flow / Custom — click to overlay",
          action: "indicators",
          hiddenHint:
            "The library entry is the toolbar button labelled 「More」 (tooltip 「Indicator library」), shown only on wide screens; on narrow windows use this lesson's 「Try it」 or expand the toolbar first. Enabled indicators appear as toolbar chips — clicking a chip only toggles on/off; there is no parameter editing or drag sorting.",
          steps: [
            {
              title: "Open the library",
              body: "The toolbar button labelled 「More」 is the library entry, with an 「Indicator library」 tooltip, shown only on wide screens. There is no global shortcut to open it; this lesson's 「Try it」 also opens it directly."
            },
            {
              title: "Browse or use the keyboard",
              body: "The library's left side has six categories: Favorites, Trend, Momentum, Volatility, Volume & Money Flow, Custom — 85 indicators in total. Keyboard inside the library: ↑↓ browse, Enter add, F favorite, / search, Esc close. The search box matches names or abbreviations."
            },
            {
              title: "Favorite the ones you use",
              body: "Click the star at a row's end, the Favorite button in detail view, or press F. Favorites are stored locally in `qstock.indicatorFavorites.v1` — no sign-in required; once signed in they sync via the API, and if sync fails only the local copy remains."
            },
            {
              title: "Overlay and toggle",
              body: "One click adds it: overlays like MA and Bollinger draw on the candles (price pane); MACD, RSI and volume get their own pane below. VOL is always on and cannot be turned off. Up to 8 indicators can run at once; click a toolbar chip to turn one on or off.",
              tip: "Built-ins use their own defaults (MA 7/25/99, MACD 12/26/9, RSI 6/12/24, BOLL 20/2); there is no parameter-editing UI in this version."
            },
            {
              title: "Do not fill the screen",
              body: "An indicator answers one question. Decide whether you are checking trend, momentum, volatility or volume before adding — and turn it off afterwards. To compute your own line, use the next lesson's custom script."
            },
          ],
        },
        {
          id: "custom-indicator",
          title: "Custom indicator scripts",
          summary: "Write calc(bars, api) in TypeScript to plot your own line",
          minutes: 6,
          figure: "custom-indicator",
          figureCaption: "Custom indicators: enter via library's Custom item, source editor, price/separate pane, validate & save",
          action: "customIndicator",
          hiddenHint:
            "「Custom」 is an item in the library's left navigation, not a top tab: open the library first. The language dropdown has TypeScript and Python, but Python is marked 「coming soon」 with validation and adding disabled — only TS can actually run.",
          steps: [
            {
              title: "Enter from the library",
              body: "Open the indicator library (the 「More」 toolbar button), then click 「Custom」 in the left navigation. Create a script, set name and short label, and pick the pane from the 「Location」 dropdown — this overrides the pane declared in the script's meta."
            },
            {
              title: "Write calc(bars, api)",
              body: "The core is calc(bars, api): iterate bars and return one row of values per bar. api offers close/open/high/low/volume/hl2/hlc3 for prices, sma/ema/highest/lowest/change/roc/atr for math, plus lines to draw and len for length (len is deprecated). Use meta.figures to declare each line's key, title and type (default line).",
              tip: "Scripts run synchronously on the main thread with a 200ms soft budget — avoid heavy loops or network calls inside calc."
            },
            {
              title: "Choose price or separate pane",
              body: "The editor's 「Location」 dropdown decides whether the script draws on the candles or in a pane below, taking priority over the script's meta. Use the price pane for overlays on the same scale as price (moving averages, channels); use a separate pane for oscillators or energy-style indicators."
            },
            {
              title: "Validate & save",
              body: "The button is actually 「Validate & save」: a Worker checks syntax and return shape first, errors show in red under the editor, and only a passing script is saved. Validation and recalculation run in a Worker with a 4-second timeout and results cached by script and bar fingerprint, falling back to the main thread on failure."
            },
            {
              title: "Toggle it like a built-in",
              body: "Once saved, the script appears in the Custom list with an 「Add to chart / Remove from chart」 toggle, and a chip shows on the chart toolbar. Custom indicators on the chart count toward the same 8-indicator limit.",
              tip: "Python shows 「coming soon」; selecting it disables validation and adding — only TypeScript actually executes."
            },
          ],
        },
      ],
    },
    {
      id: "ai",
      title: "AI",
      lessons: [
        {
          id: "ai-analysis",
          title: "AI Ask: read the chart and follow up",
          summary: "Let AI read the current chart, find key levels, then ask follow-ups",
          minutes: 4,
          figure: "ai-panel",
          figureCaption: "AI panel: Start reading, structure / key levels / what changes the view, Ask AI and session history",
          action: "ai",
          hiddenHint:
            "The AI entry is 「AI Ask」 in the far-right icon rail, or shortcut i. Desktop opens a right-side drawer, split layout has a bottom 「AI」 tab, and mobile has an AI icon in the bottom bar. There is no AI button on the quote bar itself.",
          steps: [
            {
              title: "Open AI Ask",
              body: "Click 「AI Ask」 in the far-right icon rail or press shortcut i. Desktop opens a right drawer, split layout switches to the bottom 「AI」 tab, and mobile's bottom-bar AI icon also opens a drawer. All three share one session history."
            },
            {
              title: "Let it read the chart first",
              body: "The read area has three actions: Start reading / Re-read / Clear result. It returns three parts: structure, key levels, and what would change the view. It reads the current symbol and period, so set the period before reading.",
              tip: "There are no preset buttons like 「Chart read」 or 「Value area」 — just those three read actions plus free-form questions."
            },
            {
              title: "Ask in chat",
              body: "The 「Ask AI」 box below takes direct questions; the placeholder example is 「e.g. What are the main recent risks?」. It supports new conversations, history and continuing the last thread, and sessions are saved automatically."
            },
            {
              title: "Ask for evidence, verify on the chart",
              body: "Keep probing vague conclusions: which highs/lows, which volume. AI output carries a disclaimer and is for study and review only — verify its key levels on the candles before putting them in a plan."
            },
            {
              title: "Watch the remaining quota",
              body: "The AI panel header shows 「AI remaining x/y」, and settings has an 「AI learning quota」 entry. When quota runs low, organize the structure you already have into a plan — often more useful than one more question."
            },
          ],
        },
        {
          id: "ai-strategy",
          title: "Rule lab: replay and parameters",
          summary: "Turn an idea into conditions, replay, then bind a plan",
          minutes: 6,
          figure: "strategy-lab",
          figureCaption: "Rule lab: entry / exit / sizing, replay shows equity curve, drawdown and trade details",
          action: "plan",
          hiddenHint:
            "The rule lab is inside the right rail's 「Plan」: open Plan from the quote bar, then click 「Open rule lab」. There is no 「AI writes strategy」 feature today — you fill rules yourself; templates are viewable anonymously, but copying, saving and replay require sign-in.",
          steps: [
            {
              title: "Enter the rule lab",
              body: "Click 「Plan」 on the quote bar to open the right-side plan panel, then 「Open rule lab」. There is no AI strategy writer — you assemble rules from conditions yourself. Signed out you can view templates, but copy, save and replay are gated behind sign-in."
            },
            {
              title: "Write your idea as conditions",
              body: "Entry supports MA cross, new-high breakout, price vs MA and hold N bars; exit adds stop-loss %, take-profit % and price level on top of those; sizing offers fixed amount, risk percentage or fixed share count. Do not stack too many conditions — get one simple rule running first."
            },
            {
              title: "Read the replay statistics, not one trade",
              body: "Replay reports return, max drawdown, trade count, buy-and-hold comparison, equity curve, win rate, Sharpe, Calmar and a trade list. Note that replay does not mark each fill on the candles — read the overall statistics and trade table. A short sample with a pretty curve is not a conclusion."
            },
            {
              title: "Run parameters and multi-symbol",
              body: "The parameter tool splits into Compare / Parameters / Multi-symbol. Sweep one parameter across 2–5 steps and click 「Run parameters」 for results in bulk; multi-symbol checks whether the rule only happened to work on one ticker. Consistency across symbols beats a single optimal point."
            },
            {
              title: "Bind the rule, then trade",
              body: "Click 「Bind rule」 to choose and save locally, then 「Go to trade」 — the order carries a strategy tag for later attribution. Write down 「what invalidates it」 in the plan, then walk the flow with a paper order. Execution rate says more about the process than P&L."
            },
          ],
        },
      ],
    },
    {
      id: "options",
      title: "Options",
      lessons: [
        {
          id: "option-chain",
          title: "Read the options chain",
          summary: "Pick an expiry, read quotes, add Greeks, build and price a structure",
          minutes: 5,
          figure: "option-chain",
          figureCaption: "Options chain: expiry chips, Call / Put panes, strikes in the middle, strategy drawer on row click",
          action: "optionsChain",
          hiddenHint:
            "The chain lives under the 「Derivatives」 tab on the quote bar, mainly for US stocks (HK symbols show a warrants board instead). Greek columns are off by default — open the gear icon 「List settings」 to enable them. Column headers are not clickable; add columns only in list settings.",
          steps: [
            {
              title: "Open the Derivatives tab",
              body: "Select 「Derivatives」 in the detail tabs; the panel is titled 「Options chain」. Data comes from Longbridge first, then Futu as fallback; the chain is cached about 2 minutes and summaries 1 minute, so the page warns quotes may be delayed. Some symbols have no chain — if the list is empty, switch symbol or expiry.",
              tip: "This is for research and modelling only — the page does not place option orders.",
            },
            {
              title: "Pick an expiry first",
              body: "The top row is a horizontally scrollable strip of date chips in 「M/D (N days)」 format; expired ones are marked 「Expired」. Clicking a date refreshes the whole table for that expiry. Compare near- and far-dated contracts separately — do not mix prices from different expiries.",
            },
            {
              title: "Read one row",
              body: "Strikes sit in the middle column, Calls to the left and Puts to the right, with the Call-side column order reversed. Default columns are bid, ask, mid, last, change, volume, open interest and implied volatility. Check bid/ask spread and volume before IV — a wide spread or no volume makes even a fair theoretical price hard to trade.",
              tip: "Delta, Gamma and Theta are not vendor-supplied; they are computed locally with Black–Scholes as reference values.",
            },
            {
              title: "Add columns and filter",
              body: "The toolbar switches between All / Calls / Puts and All / ITM / OTM. The gear icon 「List settings」 lets you tick Delta, Gamma, Theta, breakeven, probability of profit, seller return and mark price, set the row count (All / nearest 20 / 40 / 60 strikes) and restore defaults. Note: column headers cannot be clicked — add columns here.",
              tip: "Pick 「nearest 20 strikes」 to focus on the at-the-money area instead of filling the screen with far OTM contracts.",
            },
            {
              title: "Click a contract to open the strategy drawer",
              body: "Clicking any Call or Put row carries that leg into the 「Options strategy tool」 drawer. It offers nine templates: single leg, covered stock, vertical, straddle, strangle, calendar, diagonal, collar and butterfly. Add multiple legs and set direction, type, strike, quantity and premium per leg, then read the net premium. Arrow keys move the selection and Enter opens the drawer.",
            },
            {
              title: "Read P&L and scenarios",
              body: "The drawer shows max profit, max loss, breakevens, an at-expiry payoff chart and a near-expiry payoff chart (near month uses intrinsic value; far month uses BS with remaining days). The −2σ / −1σ / spot unchanged / +1σ / +2σ scenario table estimates expiry underlying prices from current IV along with strategy P&L; there is also a probability cone and risk summary. Without IV, scenarios use 30% as a placeholder.",
              tip: "Scenarios assume held-to-expiry — they are not forecasts. Write the invalidation into your plan so a straddle does not quietly outlive its thesis.",
            },
            {
              title: "Price a single contract",
              body: "To check one contract's theoretical price, use 「Options calculator」 inside the drawer: choose American (CRR binomial tree, early exercise allowed) or European (Black–Scholes), then edit spot, IV, risk-free rate and valuation date to see theoretical price, distance from the current price, and Delta, Gamma, Theta, Vega and Rho.",
              tip: "If it disagrees with the chain's last price, check IV, days to expiry and rate conventions first; results are per 100-share contract.",
            },
          ],
        },
        {
          id: "options-tool",
          title: "Use the options tool drawer",
          summary: "Build a structure in the chain, then read payoff, risk and the calculator",
          minutes: 4,
          figure: "options-tool",
          figureCaption: "Options strategy drawer: strategy chips, payoff chart, risk summary, ±σ scenarios and calculator",
          action: "optionsTool",
          hiddenHint:
            "The 「Options tool」 here is the button at the top-right of the symbol page's Derivatives / Options chain tab. It opens the 「Options strategy tool」 drawer, not the standalone 「Options estimator」 page under top-nav Financial tools. This lesson's 「Try it」 switches tabs and opens the drawer for you.",
          steps: [
            {
              title: "Open the drawer",
              body: "Switch to the symbol page's 「Derivatives / Options chain」 tab and click 「Options tool」 at the top-right; this lesson's 「Try it」 does both for you. The drawer is titled 「Options strategy tool」 with the current symbol and expiry as its subtitle, and it uses contracts from the live chain.",
              tip: "This is not the standalone 「Options estimator」 under top-nav Financial tools — that page uses numbers you type in by hand.",
            },
            {
              title: "Pick the contract leg",
              body: "Switch between Call / Put and choose a strike at the top, or click any row in the chain first to carry that leg into the drawer. The contract quote shows last, bid/ask, IV and locally computed Greeks; expand it for high, low, volume and open interest.",
            },
            {
              title: "Choose a strategy and edit legs",
              body: "Under 「Payoff tool」 there are nine strategies: single leg, covered stock, vertical, straddle, strangle, calendar, diagonal, collar and butterfly. Depending on the strategy you also get Call / Put, long / short and, for calendar or diagonal, a far expiry. The legs table edits side, type, strike, quantity and traded premium.",
              tip: "Run a simple single leg or vertical first, then move on to multi-leg structures like straddles and collars.",
            },
            {
              title: "Read payoff and risk",
              body: "Below the legs you get net premium, max profit, max loss and breakevens; the payoff chart puts expiry spot price on the x-axis and combined P&L on the y-axis, marking current spot and breakevens. Check whether max loss is acceptable before looking at upside.",
            },
            {
              title: "Read scenarios and probability",
              body: "「Risk summary」 says in plain language whether max loss is capped or theoretically unlimited; 「Expiry scenarios」 lists five levels from −2σ to +2σ with strategy P&L; 「Probability analysis」 draws an IV-based path band with your strikes marked. These are model assumptions, not trade results.",
              tip: "For short strategies, read the risk summary first: the gain may be just the premium collected while the loss can be much larger.",
            },
            {
              title: "Cross-check, then write a plan",
              body: "The 「Option calculator」 at the bottom lets you edit spot, IV, risk-free rate and valuation date, choose American (CRR tree) or European (Black–Scholes), and read theoretical price, distance to spot plus Delta, Gamma, Theta, Vega and Rho. Use 「Go to plan」 to record the invalidation condition.",
              tip: "If the theoretical price is far from the chain's last, check IV, days to expiry and rate conventions first; results are per 100-share contract.",
            },
          ],
        },
      ],
    },
  ],
};

/** A spotlight step shown after 「动手试试」 points at the real UI control. */
export type TutorialGuideStep = {
  /** CSS selector for the live DOM anchor; invisible anchors are dropped. */
  selector: string;
  title: string;
  body: string;
  /** Keep the tip outside a right-side drawer instead of over its content. */
  placement?: "auto" | "left";
  /**
   * "overlay": 「动手试试」 already opened a top-level modal (the indicator
   * library is z-[100]). Outline it without a full-screen scrim so the modal
   * stays bright and interactive. Default "spotlight" keeps the classic dim.
   */
  mode?: "spotlight" | "overlay";
};

const GUIDE_ZH: Partial<Record<TutorialAction, TutorialGuideStep[]>> = {
  drawing: [
    {
      selector: '[data-tour="tutorial-draw-strip"]',
      title: "这就是画线工具条",
      body: "左侧竖排就是刚打开的画线工具。点一个工具（如趋势线），在图上点起点、再点终点即可画出一笔。",
    },
    {
      selector: '[data-tour="tutorial-draw-toggle"]',
      title: "随手开关工具条",
      body: "顶部这个画笔按钮负责显示 / 隐藏工具条，默认关闭以免挡住 K 线；工具按组折叠，点分组展开更多。",
    },
  ],
  drawingEdit: [
    {
      selector: '[data-tour="tutorial-draw-mode"]',
      title: "先切回「拖动」模式",
      body: "工具条最上面这个是拖动 / 选择模式。刚画完一笔时还停在画笔工具，点它才能点选已有图形。",
    },
    {
      selector: '[data-tour="tutorial-draw-style"]',
      title: "样式条只在选中后浮出",
      body: "先随便画一笔，再用「拖动」点选它，这条浮动样式条才会出现：描边色、填充色、线宽 / 字号、改文字、锁定、删除都在这里。没有选中图形时它是隐藏的，所以这一步若没出现，先画一笔再点选。",
    },
    {
      selector: '[data-tour="tutorial-draw-clear"]',
      title: "分清「删除一条」与「清除全部」",
      body: "样式条里的删除只移除当前选中的那一条；工具条底部这个按钮会清空图上全部画线（Mod+Backspace）。本页没有撤销 / 重做，清除前先确认关键价位已写进计划。",
    },
  ],
  indicators: [
    {
      selector: '[data-tour="tutorial-indicator-library"]',
      mode: "overlay",
      placement: "left",
      title: "指标库已经打开了",
      body: "「动手试试」已切到图表并打开指标库。左侧按收藏 / 趋势 / 动量 / 波动 / 成交量与资金流 / 自定义浏览，上方搜索名称或缩写，点一下指标名就叠加到图表，行尾星标可收藏。工具条 chip 只能开 / 关，没有改参数界面，一屏别堆太多。↑↓ 浏览、Enter 加到图表、F 收藏、/ 聚焦搜索、Esc 关闭。",
    },
  ],
  customIndicator: [
    {
      selector: '[data-tour="tutorial-indicator-library"]',
      mode: "overlay",
      placement: "left",
      title: "指标库已打开，点「自定义」",
      body: "在左侧导航最下面点「自定义」新建 TypeScript 脚本，写好点「校验并保存」，通过才会像内置指标一样画线。Python 显示「即将支持」、当前不能用；脚本可放主图或独立窗格。",
    },
  ],
  ai: [
    {
      selector: '[data-tour="tutorial-ai-entry"]',
      title: "随时唤出 AI 问股",
      body: "最右图标栏这个入口打开 AI 问股，也可按 i。桌面是抽屉、分屏是底部 Tab、手机是底栏图标。先点「开始读图」，再在「问 AI」里追问。",
    },
  ],
  plan: [
    {
      selector: '[data-tour="rail-plan"]',
      title: "计划是把纪律写下来",
      body: "这里绑定规则、写清「什么情况放弃」。规则实验室也在计划面板里，回放看过统计和成交明细后，再用模拟单走一遍。",
    },
  ],
  optionsChain: [
    {
      selector: "#symbol-quote-tab-derivatives",
      title: "期权链在衍生品 Tab",
      body: "点这个「衍生品」Tab 进入期权链。按到期分组，左 Call 右 Put、中间行权价；表头不能点，加希腊字母列要走工具栏的齿轮「列表设置」。",
    },
    {
      selector: '[data-tour="tutorial-option-chain"]',
      title: "读报价、拼结构",
      body: "先看买卖价差与成交量，再看 IV；点任意一行把那条腿带进「期权策略工具」抽屉，看九种策略、盈亏平衡点与 ±σ 情景。",
    },
  ],
  optionsTool: [
    {
      selector: '[data-tour="tutorial-option-tool-drawer"] .aw-drawer-title',
      placement: "left",
      title: "期权工具抽屉在这里",
      body: "「动手试试」已经切到衍生品 Tab 并打开这个抽屉。高亮的是抽屉标题；点完成后即可在抽屉里换 Call / Put、选策略、看盈亏图与期权计算器。",
    },
  ],
  period: [
    {
      selector: '[data-tour="tutorial-chart-toolbar"]',
      title: "周期与工具都在这里",
      body: "工具条上切分时 / 分钟 / 日 / 周 / 月与 K 线样式；中间的悬浮控制条默认关闭，到图表设置里打开「显示图表控制条」才有缩放和左右移动。",
    },
  ],
  watchlist: [
    {
      selector: '[data-tour="nav-watchlist"]',
      title: "自选在左侧导航",
      body: "左侧这个入口图标显示为「行情」，点进去可以搜索并管理自选标的；若侧栏被收起，点这里展开。加自选后刷新时能更快回到当前标的。",
    },
  ],
  screener: [
    {
      selector: '[data-tour="tutorial-screener-entry"]',
      title: "用筛选器找标的",
      body: "这个图标打开选股器，可按市场、财务、行情分组筛选并排序。也可用快捷键 Shift+F 快速打开。",
    },
  ],
};

const GUIDE_EN: Partial<Record<TutorialAction, TutorialGuideStep[]>> = {
  drawing: [
    {
      selector: '[data-tour="tutorial-draw-strip"]',
      title: "This is the drawing strip",
      body: "The vertical strip on the left just opened. Pick a tool (e.g. trend line), click a start point, then an end point to draw.",
    },
    {
      selector: '[data-tour="tutorial-draw-toggle"]',
      title: "Toggle it any time",
      body: "The pen button up top shows / hides the strip; it is off by default so it never covers the candles. Tools are grouped — open a group for more.",
    },
  ],
  drawingEdit: [
    {
      selector: '[data-tour="tutorial-draw-mode"]',
      title: "Switch back to Drag first",
      body: "The top button of the strip is Drag / select mode. Right after drawing you are still in the pencil tool — click this before clicking an existing shape.",
    },
    {
      selector: '[data-tour="tutorial-draw-style"]',
      title: "The style bar is selection-only",
      body: "Draw one shape, then click it in Drag mode: this floating bar appears with stroke, fill, width / font size, edit text, lock and delete. With nothing selected it stays hidden — if this step is skipped, draw and select a shape first.",
    },
    {
      selector: '[data-tour="tutorial-draw-clear"]',
      title: "One delete vs clearing everything",
      body: "Delete on the style bar removes only the selected shape; this button at the bottom of the strip clears every drawing on the chart (Mod+Backspace). There is no undo/redo here — check your plan before clearing.",
    },
  ],
  indicators: [
    {
      selector: '[data-tour="tutorial-indicator-library"]',
      mode: "overlay",
      placement: "left",
      title: "The library is already open",
      body: "「Try it」 has switched to the chart and opened the indicator library. Browse Favorites / Trend / Momentum / Volatility / Volume & Flow / Custom on the left, or search by name or abbreviation above; click an indicator to overlay it and use the star to favorite it. Toolbar chips only toggle on/off — there is no parameter UI, so do not fill the screen. ↑↓ to browse, Enter to add, F to favorite, / to focus search, Esc to close.",
    },
  ],
  customIndicator: [
    {
      selector: '[data-tour="tutorial-indicator-library"]',
      mode: "overlay",
      placement: "left",
      title: "Library open — click 「Custom」",
      body: "Click 「Custom」 at the bottom of the left nav to create a TypeScript script, then 「Validate & save」 — only passing scripts plot like built-ins. Python shows coming soon and cannot be used. Scripts can sit on the price pane or in a separate pane.",
    },
  ],
  ai: [
    {
      selector: '[data-tour="tutorial-ai-entry"]',
      title: "Summon AI Ask any time",
      body: "This far-right icon opens AI Ask, or press i. Drawer on desktop, bottom tab in split layout, bottom-bar icon on mobile. Click 「Start reading」, then follow up in 「Ask AI」.",
    },
  ],
  plan: [
    {
      selector: '[data-tour="rail-plan"]',
      title: "Write the discipline down",
      body: "Bind rules and note 「what invalidates this」 here. The rule lab lives in the plan panel too — read the replay statistics and trade list, then walk through with a paper order.",
    },
  ],
  optionsChain: [
    {
      selector: "#symbol-quote-tab-derivatives",
      title: "The chain is under Derivatives",
      body: "Open the 「Derivatives」 tab for the options chain. It groups by expiry with Calls left, Puts right and strikes in the middle. Column headers are not clickable — use the gear icon 「List settings」 to add Greek columns.",
    },
    {
      selector: '[data-tour="tutorial-option-chain"]',
      title: "Read quotes, build a structure",
      body: "Check spread and volume before IV; click any row to carry that leg into the 「Options strategy tool」 drawer with nine templates, breakevens and ±σ scenarios.",
    },
  ],
  optionsTool: [
    {
      selector: '[data-tour="tutorial-option-tool-drawer"] .aw-drawer-title',
      placement: "left",
      title: "The options tool drawer",
      body: "「Try it」 has switched to Derivatives and opened this drawer. The title is highlighted; after finishing, switch Call / Put, pick a strategy, and read the payoff chart and calculator inside.",
    },
  ],
  period: [
    {
      selector: '[data-tour="tutorial-chart-toolbar"]',
      title: "Periods and tools live here",
      body: "Switch intraday / minute / day / week / month and candle style here. The floating view-control bar is off by default — enable 「Show chart controls」 in chart settings for zoom and pan.",
    },
  ],
  watchlist: [
    {
      selector: '[data-tour="nav-watchlist"]',
      title: "Watchlist is in the left nav",
      body: "This entry is labelled 「Markets」 in the UI; open it to search and manage watchlisted symbols. If the sidebar is collapsed, expand it here.",
    },
  ],
  screener: [
    {
      selector: '[data-tour="tutorial-screener-entry"]',
      title: "Find symbols with the screener",
      body: "This icon opens the screener — filter by market, financials and quotes, then sort. Shortcut: Shift+F.",
    },
  ],
};

/** Stable reference so guide effects do not re-run on every render. */
const NO_GUIDE_STEPS: TutorialGuideStep[] = [];

export function getTutorialGuide(
  locale: string,
  action: TutorialAction | null,
): TutorialGuideStep[] {
  if (!action || action === "none") return NO_GUIDE_STEPS;
  const source = tutorialLocale(locale) === "zh" ? GUIDE_ZH : GUIDE_EN;
  return source[action] ?? NO_GUIDE_STEPS;
}

export type TutorialLocale = "zh" | "en";

const LOCALES: Record<TutorialLocale, Localized> = { zh: ZH, en: EN };

export function tutorialLocale(locale: string): TutorialLocale {
  return locale.startsWith("zh") ? "zh" : "en";
}

export function getTutorialUi(locale: string): TutorialUi {
  return LOCALES[tutorialLocale(locale)].ui;
}

export function getTutorialGroups(locale: string): TutorialGroup[] {
  return LOCALES[tutorialLocale(locale)].groups;
}

export const TUTORIAL_LESSON_COUNT = ZH.groups.reduce(
  (n, g) => n + g.lessons.length,
  0,
);
