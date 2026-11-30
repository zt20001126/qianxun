# 芊浔民宿项目测试报告

被测基线 `75b2a4f`。测试访问本地构建和临时 MySQL 8 容器，外部微信支付接口使用测试替身。

## 确认的问题

1. **高风险 · 微信关单状态未知时，住宿库存提前释放。** 已向微信下单的测试交易到期后，模拟关闭与查询均失败。另一会员请求预订同一房间和日期时，`POST /api/app/payments/prepay` 返回 HTTP 200，按 V3.2 应返回 409。库存查询根据 `expires_at` 排除超时锁房，即使支付与锁房仍为 `PENDING`。如果原交易在截止前已经支付且通知迟到，后续占位可能导致原交易结算库存校验失败。测试只使用模拟网关和临时库。 [房态查询](../../backend/src/main/resources/mapper/availability/AvailabilityMapper.xml#L38) · [回归用例](../../backend/src/test/java/com/qianxun/homestay/modules/payment/PaymentFlowApiIntegrationTest.java#L615)
2. **中风险 · 后台经营总览缺少三个已确认的月度指标。** Chrome 中切至「按月统计」，模拟 API 分别返回未入住营业额 120 元、已入住营业额 80 元、净利润 65 元。页面显示 200 元合计营业额，缺少两项独立营业额和净利润。 [看板指标实现](../../frontend/admin/src/views/home/index.vue#L181) · [浏览器用例](test_code/admin_dashboard.py)

## 小程序自动化失败

- 民宿介绍位置入口仍按旧版断言。页面已按当前设计说明移除该入口，旧测试仍要求存在。 [设计说明](../../DESIGN.md#L124) · [原断言](../../frontend/miniprogram/tests/inn-intro-location.test.cjs#L55)
- 通用滚动渐变检查包含全屏交通地图。该页显式禁用页面滚动，原生地图手势单独工作，通用测试仍要求 `onPageScroll`。 [页面配置](../../frontend/miniprogram/packages/traffic-guide-2/index.json#L3) · [原断言](../../frontend/miniprogram/tests/navigation-fade.test.cjs#L60)
- 首页房态回刷测试夹具缺少 `wx.getSystemInfoSync` 和 `wx.getMenuButtonBoundingClientRect`。临时给夹具补齐两个返回值后，该文件 6 项测试全部通过。 [测试夹具](../../frontend/miniprogram/tests/room-return-refresh.test.cjs#L34)

## 执行结果

| 检查 | 结果 |
|---|---|
| 后端基线 JUnit 全量 | 243 项执行，243 项通过，0 失败，0 跳过。集成测试使用 MySQL 8 |
| 新增 MySQL 8 / MockMvc 回归 | 1 项执行，1 项失败，实际 200，预期 409 |
| 管理后台生产构建 | 通过 |
| Chrome 冒烟 | 登录路由保护通过，月度指标核查失败 |
| 小程序类型检查 | 通过 |
| 小程序 Node 自动化 | 44 项执行，41 项通过，3 项失败，0 跳过；新增的退出支付页关单场景 3 项均通过 |
| Compose 配置解析 | 通过 |

[复测命令](test_code/README.md) · [用例清单](test_cases.md) · [测试计划](test_plan.md)

## 验收结论

**不可上线。** 微信关单状态未知时的库存提前释放可通过接口复现。后端与小程序运行范围见上表。微信开发者工具、真机、实际商户支付及退款、云存储和邮件服务尚未联调，管理后台浏览器验证使用模拟 API。
