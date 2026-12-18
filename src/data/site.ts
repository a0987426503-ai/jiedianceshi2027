export const SITE_META = {
  brandName: '节点测试2027',
  labCode: 'JDCS-2027',
  domain: 'jiedianceshi2027.homes',
  siteUrl: 'https://jiedianceshi2027.homes',
  tagline: '客观测试口径 · 20家核心机场SSOT榜单 · 科学选型实验室',
  description:
    '节点测试2027（jiedianceshi2027.homes）聚焦机场品牌推荐、20家现役核心榜单、环球梯10档权威SSOT、可复现节点测试方法论与客户端协议配置解析，帮助用户稳妥对比选型。',
  telegramHandle: '@swbl1100',
  telegramUrl: 'https://t.me/swbl1100',
  disclosureText: '含推广链接，通过链接注册可能为本站带来佣金',
  copyrightYear: '2027',
} as const;

export interface NavChildLink {
  label: string;
  href: string;
  note: string;
}

export interface NavSection {
  id: string;
  label: string;
  href: string;
  summary: string;
  items: NavChildLink[];
}

export const PRIMARY_NAV: NavSection[] = [
  {
    id: 'board',
    label: '推荐榜单',
    href: '/ceshi-bang/',
    summary: '20家锁定顺位总榜、排位声明与78档参考套餐对比',
    items: [
      { label: '2027 核心机场总榜', href: '/ceshi-bang/', note: '第1名环球梯领衔，1–20名持久化顺位清单' },
      { label: '环球梯 (#1) 权威专刊', href: '/huanqiuti-teji/', note: '10档现售SSOT、最低¥19月付、学生¥96年付及HQ66' },
      { label: '78档参考套餐横向表', href: '/taocan-bijiao/', note: '按月付/年付/不限时过滤全站参考套餐资费' },
    ],
  },
  {
    id: 'catalog',
    label: '机场档案',
    href: '/jichang-kucun/',
    summary: '20家现役机场独立档案、1v1对比工作台与风控隔离说明',
    items: [
      { label: '20家现役机场库存', href: '/jichang-kucun/', note: '每家10条定制问答、专线属性、协议栈与有效入口' },
      { label: '品牌 1v1 对照工作台', href: '/pinpai-pk/', note: '同屏比较任意两家品牌的专线、协议、优惠码与档位' },
      { label: '历史隔离与避坑指南', href: '/fengxian-geli/', note: '历史23家严格隔离规则与按月试水避坑原则' },
    ],
  },
  {
    id: 'methodology',
    label: '测试方法论',
    href: '/ceshi-fangfa/',
    summary: '可复现节点测试规范、专线协议科普与客户端适配',
    items: [
      { label: '节点测试口径与规范', href: '/ceshi-fangfa/', note: 'URL-Test、单线程/多线程、晚高峰抖动与零虚构红线' },
      { label: '专线线路与传输协议', href: '/xieyi-shiyanshi/', note: 'IEPL/IPLC/BGP、VLESS/Trojan/Hysteria 2 深度拆解' },
      { label: '客户端调度与兼容性', href: '/kehuduan-shipei/', note: 'Clash Verge Rev/Mihomo/sing-box/Shadowrocket 指南' },
    ],
  },
  {
    id: 'pillars',
    label: '专题矩阵',
    href: '/zhuanlan/',
    summary: '四大核心专题支柱与200篇独立内容规划台账',
    items: [
      { label: '四大专题支柱总览', href: '/zhuanlan/', note: '测量规范、线路节点、客户端调度与选型避坑' },
      { label: '200篇内容规划台账', href: '/ceshi-baogao/', note: '按 20+20+100+60 四批次统筹规划的内容蓝图' },
    ],
  },
  {
    id: 'tools',
    label: '实用工具',
    href: '/danwei-suanjia/',
    summary: '单GB成本算价器、百科问答中心与站内全文检索',
    items: [
      { label: '单GB与倍率算价器', href: '/danwei-suanjia/', note: '结合节点倍率、有效天数与周期计费核算单GB成本' },
      { label: '全站 FAQ 问答库', href: '/baike-wenda/', note: '聚合首页与20家品牌共210条独立专业问答' },
      { label: '站内全文检索', href: '/quanzhan-jiansuo/', note: '基于 Pagefind WebAssembly 的本地瞬间检索' },
    ],
  },
  {
    id: 'about',
    label: '关于与披露',
    href: '/zhanne-guanyu/',
    summary: '站点定位、商业推广关系披露与合规免责声明',
    items: [
      { label: '关于节点测试2027', href: '/zhanne-guanyu/', note: '网站定位、数据原则与唯一 Telegram @swbl1100' },
      { label: '商业合作与推广披露', href: '/hezuo-pilu/', note: '佣金关系披露与编辑排名/客观自测边界' },
      { label: '隐私政策与免责声明', href: '/yinsi-mianze/', note: '本地浏览隐私声明与第三方服务使用风险边界' },
    ],
  },
];

export interface PillarDefinition {
  slug: 'ceshi-guifan' | 'xianlu-jiedian' | 'kehuduan-tiaoyou' | 'xuanxing-bizheng';
  code: string;
  name: string;
  lead: string;
  objectives: string[];
  keyMetrics: string[];
}

export const TOPIC_PILLARS: PillarDefinition[] = [
  {
    slug: 'ceshi-guifan',
    code: 'PILLAR-A',
    name: '自测实验规程与噪声剥离',
    lead: '围绕家用宽带实盘校验逻辑，拆解本地路由出口剥离、HTTPS 握手首包耗时测算、晚间拥堵期速率方差距阵及远端域名防漏排查，确立可跨设备复现的基准规范。',
    objectives: [
      '界定网关回显 Ping 值与隧道全链路 URL 探测之间的误差由来',
      '制定晚间八点后多轮采样、剔除奇异峰值的人工记录准则',
      '辨析单连接文件拉取速率与多并发测速在真实交互中的体感背离',
    ],
    keyMetrics: ['握手首包毫秒口径', '晚高峰抖动方差', '单流稳态均值', '远端解析校验'],
  },
  {
    slug: 'xianlu-jiedian',
    code: 'PILLAR-B',
    name: '跨境电路构型与区域路由',
    lead: '从物理层传输电路切入，解剖二层以太网私有通道、租用跨境电路、三网广播汇聚与直连出口的构型特征，对照香港、日本、新加坡及北美落地机房的区域约束。',
    objectives: [
      '梳理私有二层专线电路与公网骨干多线汇聚在防堵机制上的差异',
      '量化华北、华东、华南三网宽带接入首跳省份城域网的跳数代价',
      '厘清原生机房地址、Anycast 广播出口与特定 AI 会话锁区稳定度',
    ],
    keyMetrics: ['境内入网省市', '跨境传输载体', '三网互通跳数', '地区IP纯净度'],
  },
  {
    slug: 'kehuduan-tiaoyou',
    code: 'PILLAR-C',
    name: '多端代理内核与规则工程',
    lead: '依托 VLESS、Trojan、Hysteria 2 与现代 Shadowsocks 标准，精讲桌面、移动及网关环境下的主流开源内核选型、虚拟网卡接管、二进制规则挂载与切网排障流程。',
    objectives: [
      '对照虚拟网卡底层接管与常规桌面代理端口在终端研发场景的适应面',
      '通过编译二进制后缀规则库缩减移动端后台常驻内存占用与冷启耗时',
      '化解移动蜂窝网络与局域网无线热点切换造成的长会话僵尸连接',
    ],
    keyMetrics: ['开源内核版本', '假IP映射命中', '二进制规则编译', '切换断流恢复'],
  },
  {
    slug: 'xuanxing-bizheng',
    code: 'PILLAR-D',
    name: '厂商台账核对与消费防线',
    lead: '以二十家现役服务商台账及环球梯十档基准库为据，倡导七日入门月卡试跑、冷备量化叠加以消除单点中断、单 G 摊薄算账及旧名录隔离四大防坑要点。',
    objectives: [
      '借助低成本短期月卡在个人宽带晚间实盘观测七天再决策续期',
      '将节点倍率系数与周期重置机制纳入真实每 G 开销均摊矩阵',
      '主动剔除早期网络流传的退场名录与停售低价档，封堵过期失效风险',
    ],
    keyMetrics: ['短期试跑门坎', '周期每G摊薄', '倍率折算敏感', '通道在线状态'],
  },
];

export const FOOTER_COLUMNS = [
  {
    id: 'rankings',
    title: '推荐榜单与品牌',
    links: [
      { label: '2027 核心机场排行榜', href: '/ceshi-bang/' },
      { label: '20家现役机场档案库', href: '/jichang-kucun/' },
      { label: '第2名：大佬云档案', href: '/jichang-kucun/dalaoyun/' },
      { label: '第3名：云界线档案', href: '/jichang-kucun/yunjixiexian/' },
      { label: '第7名：闪跃档案', href: '/jichang-kucun/shanyue/' },
    ],
  },
  {
    id: 'huanqiuti',
    title: '环球梯 (#1) 专题中心',
    links: [
      { label: '环球梯 10 档权威 SSOT', href: '/huanqiuti-teji/' },
      { label: '环球梯深度品牌档案', href: '/jichang-kucun/huanqiuti/' },
      { label: '学生 ¥96 年付与轻享 ¥19', href: '/huanqiuti-teji/#ssot-plans' },
      { label: '优惠码 HQ66 使用说明', href: '/huanqiuti-teji/#hq66-guide' },
      { label: '环球梯 vs 大佬云对比', href: '/pinpai-pk/?a=huanqiuti&b=dalaoyun' },
    ],
  },
  {
    id: 'compare',
    title: '评测比较与决策工具',
    links: [
      { label: '78档参考套餐全表', href: '/taocan-bijiao/' },
      { label: '品牌 1v1 横向对比台', href: '/pinpai-pk/' },
      { label: '单GB与倍率算价器', href: '/danwei-suanjia/' },
      { label: '站内全文检索中心', href: '/quanzhan-jiansuo/' },
      { label: '历史23家隔离与风险说明', href: '/fengxian-geli/' },
    ],
  },
  {
    id: 'tech',
    title: '测试方法与技术知识',
    links: [
      { label: '节点测试规范与零虚构声明', href: '/ceshi-fangfa/' },
      { label: '专线线路与传输协议百科', href: '/xieyi-shiyanshi/' },
      { label: '代理客户端生态与适配', href: '/kehuduan-shipei/' },
      { label: '四大专题支柱导航', href: '/zhuanlan/' },
      { label: '节点测试规范专栏', href: '/zhuanlan/ceshi-guifan/' },
    ],
  },
  {
    id: 'content',
    title: '内容规划与百科问答',
    links: [
      { label: '200篇原创内容规划台账', href: '/ceshi-baogao/' },
      { label: '全站 210 条高频 FAQ', href: '/baike-wenda/' },
      { label: '专线架构专栏', href: '/zhuanlan/xianlu-jiedian/' },
      { label: '客户端调优专栏', href: '/zhuanlan/kehuduan-tiaoyou/' },
      { label: '选型避坑专栏', href: '/zhuanlan/xuanxing-bizheng/' },
    ],
  },
  {
    id: 'governance',
    title: '关于与合规披露',
    links: [
      { label: '关于节点测试2027', href: '/zhanne-guanyu/' },
      { label: '商业推广关系披露', href: '/hezuo-pilu/' },
      { label: '隐私政策与免责声明', href: '/yinsi-mianze/' },
      { label: 'Telegram 联系 @swbl1100', href: 'https://t.me/swbl1100', external: true },
    ],
  },
] as const;
