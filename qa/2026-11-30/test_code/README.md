# 复测命令

从仓库根目录运行以下命令。后端接口集成测试使用 Testcontainers，需要 Docker。微信网关由测试替身模拟。

```powershell
mvn -B -s backend/maven-settings/aliyun.xml -f backend/pom.xml test
mvn -B -s backend/maven-settings/aliyun.xml -f backend/pom.xml '-Dtest=PaymentFlowApiIntegrationTest#expiredWechatTradeBlocksNewReservationsUntilProviderClosureIsConfirmed' test
npm --prefix frontend/admin run build
npm --prefix frontend/miniprogram run typecheck
$miniTests = Get-ChildItem frontend/miniprogram/tests -Filter '*.test.cjs' | Select-Object -ExpandProperty FullName
node --test $miniTests
python qa/2026-11-30/test_code/admin_dashboard.py --chrome 'C:/Program Files/Google/Chrome/Application/chrome.exe'
```

新增接口用例放在项目原有的 [PaymentFlowApiIntegrationTest.java](../../../backend/src/test/java/com/qianxun/homestay/modules/payment/PaymentFlowApiIntegrationTest.java) 中。项目基线的全量测试在编译新增用例前启动，新增用例另行运行。

浏览器核查使用本机 Python Playwright 和 Chrome，运行前先完成管理后台构建。脚本将 API 请求拦截到本地模拟响应。
