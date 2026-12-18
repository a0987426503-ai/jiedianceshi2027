export interface TestingDimension {
  code: string;
  title: string;
  whatItMeasures: string;
  commonPitfall: string;
  howToVerifyLocally: string;
}

export interface LineSpec {
  id: string;
  name: string;
  topology: string;
  congestionProfile: string;
  bestFor: string;
  caution: string;
}

export interface ProtocolSpec {
  id: string;
  name: string;
  transportLayer: string;
  handshakeTrait: string;
  supportedClients: string[];
  diagnosticFocus: string;
}

export interface ClientSpec {
  id: string;
  name: string;
  platforms: string[];
  coreEngine: string;
  ruleFormat: string;
  importMode: string;
  verificationTips: string;
}

export const TESTING_DIMENSIONS: TestingDimension[] = [
  {
    code: 'METRIC-01',
    title: '端到端 URL-Test 与 ICMP Ping 口径区分',
    whatItMeasures: '衡量从本地代理内核建立 TCP 连接、完成 TLS 握手并接收目标站点 HTTP 204 首包的总往返时延。',
    commonPitfall: '误把机房入口服务器对纯 ICMP 回显包的响应时间当成真实代理可用延迟，忽略中转层转发与远端 TLS 握手损耗。',
    howToVerifyLocally: '在 Clash Verge Rev、Mihomo 或 v2rayN 中统一设定相同的测试 URL（如 generate_204），连续采样五次取中位数并标注测试时间段。',
  },
  {
    code: 'METRIC-02',
    title: '晚高峰（20:00–23:00）单线程速率与抖动方差',
    whatItMeasures: '衡量居民宽带高峰拥塞窗口下，单条 TLS 隧道拉取大文件时的持续吞吐稳态及相邻秒级速率波动幅度。',
    commonPitfall: '仅在凌晨非高峰时段跑多线程测速图，或者把多个并行连接叠加出来的峰值带宽当成视频拖动起播、终端包下载体验。',
    howToVerifyLocally: '建议在工作日及周末 20:30 后，关闭多线程加速器，分别用单线程与 4 线程拉取固定测速对象，记录掉速幅度与重传情况。',
  },
  {
    code: 'METRIC-03',
    title: '国内入网入口城市与三网互联特征',
    whatItMeasures: '观察订阅节点解析后的首跳入口归属地（如广东、沪杭、京津）以及当地电信、联通、移动宽带的跨省路由跳数。',
    commonPitfall: '只关注落地国家标签（如香港或东京），却忽视北方宽带连入华南单线入口时本身产生的跨省几十毫秒往返时延。',
    howToVerifyLocally: '使用路由追踪检查本地网关至首跳接入域名之间的跳数变化，优先筛选入网省市贴近自身物理位置的节点分支。',
  },
  {
    code: 'METRIC-04',
    title: 'DNS 泄漏排查与落地 IP 风控隔离',
    whatItMeasures: '确认境外域名解析请求是否全程随隧道在远端完成解析，以及交互式 AI 或店铺后台会话是否维持单一固定出口地域。',
    commonPitfall: '开启系统代理后浏览器仍启用独立加密 DNS 直连抢跑，导致分流规则失效或跨国登录态跳变触发账户安全二次验证。',
    howToVerifyLocally: '核对客户端 Fake-IP 或远程解析配置，关闭浏览器内建额外 DoH 覆写，并通过公开 IP 归属检测校验出口地域保持一致。',
  },
];

export const LINE_SPECS: LineSpec[] = [
  {
    id: 'iepl',
    name: 'IEPL 二层以太私有线',
    topology: '境内汇聚节点依托电信运营商级跨境点对点电路直穿至离岸机房，跟公网常规海缆出国端口实现物理切分。',
    congestionProfile: '夜晚高并发拥堵窗口期间链路抖动幅度可控，有助于维持交互终端跟高频对话网页的顺畅回显。',
    bestFor: '终端代码协作、不间断海外接口联调、线上白板讨论与重交互办公场景。',
    caution: '物理租用电路造价偏高，且最终访问顺滑度仍会受到用户所在省市家用宽带进入接入城域网质量影响。',
  },
  {
    id: 'iplc',
    name: 'IPLC 跨境商用专线',
    topology: '租用专属跨境私有数字电路于境内边界网关打包后点对点传向目的端机房，避开常规公共网关的排队队列。',
    congestionProfile: '路由走向清晰固定，长会话持续保持丢包率可控度普遍优于普通公网跨境转发通道。',
    bestFor: '多店铺后台协同巡检、大容量研究文献同步与高在线持续连接任务。',
    caution: '各服务商采买电路口岸容量、并发用户密度和备份路由冗余存在高低之别，依然遵循七天入门月卡验线原则。',
  },
  {
    id: 'bgp',
    name: 'BGP 多运营商汇聚入口',
    topology: '境内机房入口同时公告多家主要电信运营商广播路由，按照访问源头运营商归属动态择近接入后再向外递交。',
    congestionProfile: '跨电信、联通、移动混合换网条件适配面广，出门频繁切换家庭无线网与蜂窝流量时切换感顺畅。',
    bestFor: '家中办理双宽带或者白天黑夜高频在桌面和移动蜂窝之间切换的人群。',
    caution: '如果境外段链路本身未再叠加私线而改走上游公共带宽，碰上特殊节日海缆检修照样存在时段性起伏。',
  },
  {
    id: 'direct',
    name: '直连基准对照组',
    topology: '本地加密包不经过任何境内优化接入节点，径直顺着家里运营商默认国际海缆端口投递给境外服务器。',
    congestionProfile: '全面暴露于本地运营商标配出国路由负载之中，夜间高并发时间极其容易触发重传掉速和时延陡增。',
    bestFor: '只宜用于理论科普对照或充当极低频文本请求兜底认知，不适合当作常驻主力架构。',
    caution: '收录在册的现役二十家机场档案均普遍采纳专线或汇聚中转形态，无纯直连冒充方案。',
  },
];

export const PROTOCOL_SPECS: ProtocolSpec[] = [
  {
    id: 'vless',
    name: 'VLESS 轻量现代协议族',
    transportLayer: '极简无冗余头部封装配合 Vision 避震流控或加密载波隧道',
    handshakeTrait: '省略无用重复加解密开销，在大并发或高吞吐下载下对宿主机处理器压力更加轻微。',
    supportedClients: ['Clash Verge Rev', 'Mihomo', 'sing-box', 'v2rayN', 'Shadowrocket', 'Hiddify'],
    diagnosticFocus: '需留意客户端引擎大版本不要滞后太远，早年停更旧客户端解析新流控标识极易直接报错空白。',
  },
  {
    id: 'trojan',
    name: 'Trojan 标准 HTTPS 拟态信道',
    transportLayer: '完整复刻通用 web 密文信道握手规格传输载荷',
    handshakeTrait: '外层指纹形态契合常见安全浏览网页行为，历经多年检验后老中青三代软件基本实现开箱即用。',
    supportedClients: ['Clash Verge Rev', 'Shadowrocket', 'Stash', 'Surge', 'v2rayN', 'OpenClash'],
    diagnosticFocus: '客户端机器本地 clock 必须同互联网授时同步在几秒误差以内，日期年份出错将立刻卡在认证步骤。',
  },
  {
    id: 'hysteria2',
    name: 'Hysteria 2 高损补偿参照协议',
    transportLayer: '围绕 QUIC 无连接传输构建的新式抗丢包拥塞控制',
    handshakeTrait: '面对高物理丢包率劣质链路时敢于主动抢发冗余包补齐吞吐，擅长弱网挽救速度。',
    supportedClients: ['Mihomo', 'Clash Verge Rev', 'sing-box', 'Shadowrocket', 'Hiddify'],
    diagnosticFocus: '部分地域晚间时段针对持续高带宽 UDP 连接施行限速断流策略，碰壁时务必手切回归 TCP 隧道验证。',
  },
  {
    id: 'shadowsocks',
    name: 'Shadowsocks 现代安全流规格',
    transportLayer: '精简轻量认证对称加密载道',
    handshakeTrait: '数学算力消耗堪称各协议中最轻，跑在低算力家庭旁路由小处理器上依然轻松维持高速。',
    supportedClients: ['Clash Verge Rev', 'Shadowrocket', 'Surge', 'v2rayN', 'OpenClash'],
    diagnosticFocus: '当代部署全面转向新世代防重放安全密文体系，彻底弃用早年存在特征缺陷的旧代混淆算法。',
  },
];

export const CLIENT_SPECS: ClientSpec[] = [
  {
    id: 'clash-verge-rev',
    name: 'Clash Verge Rev',
    platforms: ['Win 桌面环境', 'Mac 桌面环境', 'Linux 发行版'],
    coreEngine: 'Mihomo 新生代内核',
    ruleFormat: 'YAML 规则树搭配二进制 MRS 词库',
    importMode: '订阅地址一键拉取或本机配置同步',
    verificationTips: '可在面板设置页指定 204 测速接口地址；研发环境若需让终端包管理器顺畅走隧道，记得切换至虚拟网卡接管模式。',
  },
  {
    id: 'flclash',
    name: 'FlClash 跨端套件',
    platforms: ['Win 终端', 'Mac 终端', 'Linux 终端', '安卓手持端'],
    coreEngine: 'Mihomo 统一核心',
    ruleFormat: '声明式 YAML 与地理库规则',
    importMode: '通用 YAML 托管地址导入',
    verificationTips: '跨端UI风格一致且安装包体积小，方便多机党保持操作连贯性；拉取新订阅后留意余量重置周期字段是否正确渲染。',
  },
  {
    id: 'v2rayn',
    name: 'v2rayN 7.x 多核套件',
    platforms: ['Win PC 架构', 'Mac 苹果桌面', 'Linux 桌面'],
    coreEngine: 'Xray 与 sing-box 双引擎自由切换',
    ruleFormat: 'JSON 结构化规则集及 SRS 格式',
    importMode: '原始通用 URI 文本与远程订阅链接',
    verificationTips: '凭借多核灵活切换能力，极适合在同一台桌面电脑上比对两条订阅线的真连接耗时差异与多端口隔离分流效果。',
  },
  {
    id: 'v2rayng',
    name: 'v2rayNG 安卓端',
    platforms: ['安卓手机与平板'],
    coreEngine: 'Xray 移动精简内核',
    ruleFormat: '自定义路由组配合分应用排除清单',
    importMode: '在线链接订阅或剪贴板批量识别',
    verificationTips: '建议借助分应用名单将境内高频支付、地图导航与社交应用划入直连白名单，能有效压缩后台续航耗电并省下宝贵月度流量。',
  },
  {
    id: 'shadowrocket',
    name: 'Shadowrocket 小火箭',
    platforms: ['iPhone 手机', 'iPad 平板', 'M芯片桌面端'],
    coreEngine: '轻量化网络扩展引擎',
    ruleFormat: '本地 .conf 文本配置与远程列表挂载',
    importMode: '扫描二维码或粘入托管订阅地址',
    verificationTips: '首次装机建议把设置内默认延迟测定逻辑改为网址连通测试模式，避免虚低握手回显误导日常体感评估。',
  },
  {
    id: 'stash',
    name: 'Stash 与 Surge 生态',
    platforms: ['苹果移动设备', '苹果桌面端'],
    coreEngine: 'Apple 规则引擎扩展体系',
    ruleFormat: 'Clash 风格托管或专属模组语法',
    importMode: '受管订阅叠加本地规则覆写脚本',
    verificationTips: '擅长针对高频 AI 会话域名设置策略组锁区，阻断自动测速在多国落地之间反复横跳导致的账号二次安全拦截。',
  },
  {
    id: 'sing-box-karing-hiddify',
    name: 'sing-box / Karing / Hiddify',
    platforms: ['主流桌面系统', '安卓与苹果手持端'],
    coreEngine: 'sing-box 全能现代网络平台',
    ruleFormat: '高效二进制 SRS 路由词库',
    importMode: '自动探测多格式远程配置链接',
    verificationTips: '原生适配新一代加密握手头与虚拟网卡接管，开启 SRS 编译词库能显著削减手机常驻内存占用，延长低电量设备待机时长。',
  },
  {
    id: 'openclash',
    name: 'OpenClash 路由网关插件',
    platforms: ['OpenWrt 家庭主旁路由'],
    coreEngine: 'Mihomo 网关转发内核',
    ruleFormat: '透明代理配置与 Fake-IP 映射表',
    importMode: '后台 Cron 自动周期更新节点表',
    verificationTips: '部署局域网网关代理务必梳理清晰 IPv6 前缀通告及旁路防火墙 NAT 伪装规则，消除内网双栈设备偷偷直连泄漏的风险。',
  },
];
