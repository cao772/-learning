# 循序学习 · Python 并发与高性能后端

## 文件和入口

独立课程来自 [学习仓库已核对版本](https://github.com/cao772/-learning/commit/897131c60bc8eafc3b8a23703016e99d2af99c2a)。维护源在该版本的 `src/concurrency/` 与 `scripts/build-concurrency.cjs`，网页只需要生成的 `python-concurrency.html`，已内嵌 7 课 Python 脚本。课程支持按单元定位，如 `/learn/concurrency#3.3`、`/learn/concurrency#4.3`、`/learn/concurrency#5.1`。

## 适配实际部署版本

此次在 `codex/local-latest` 的 Flask 版本上完成路由、访客与站主入口、站主进度桥接、导出和镜像文件列表的增量改动。生产首页已使用星图，样式和组件与这份旧模板不同。在当前运行版本的源码上做增量移植，保留原有首页和其他课程。不要用整份旧分支替换服务器。

1. 对照实际部署的源码、镜像和本地改动，在独立工作树中接入课件。使用现有学习页的静态资源或模板管线，保留 `#courses` 里的大模型、新知和论文专题。新入口使用当前线上课程组件，文字为“Python 并发与高性能后端”，操作为“打开动态路线”。
2. 保留站点原有访问范围。在 Flask 版本里，只有启用公开阅读的实例对访客开放新课。登录后使用单独的站主进度键，访客与离线版本只使用本机浏览器。若部署版本已有新的进度服务，按现有契约映射 last、done 和 notes，保留已有记录。
3. Docker 镜像或静态发布清单须包含单文件课程。确认原有站点入口、静态资源、备案页脚、学习记录正常。变更只涉及课程，不需要修改域名或其他应用。

## 检查

在已装仓库依赖的环境运行以下检查。

```sh
python3 -m unittest discover -s tests -p 'test_concurrency_course.py' -v
node --check hub/static/course-sync.js
node --check hub/static/hub.js
node --check scripts/export-learning-state.js
```

在待发布构建中分别查看桌面与手机宽度。从首页的“循序学习”打开新课。确认链接片段直达、播放导览、暂停和重播可用。对比 4.3 中的两种策略，再验证 5.1 的临界值。用测试记录确认刷新恢复、导出和访客隔离。发布后从生产首页进入课程，回报地址、部署版本和结果。验证不通过时撤回这一增量，保留进度数据。
