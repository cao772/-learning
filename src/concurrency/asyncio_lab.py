#!/usr/bin/env python3
"""Python 并发入门 | 从两次检索到 Agent 响应延迟

需要 Python 3.11 或更新版本，只用标准库。保存为 .py 文件，在终端中运行。
Mac / Linux    python3 asyncio_lab.py 1
Windows        py -3 asyncio_lab.py 1

把数字换成 1–7 选择课程。加 --code 看本课的函数，加 --answer 看推理。
用 list 看课程目录，用 all 跑完整套。每一课都可以单独运行。
在终端单独运行一课会暂停，方便先预测，按回车继续。所有服务都是模拟的，
只在本机计算和计时，不访问网络、数据库或真实业务数据。
"""
import argparse
import asyncio
import inspect
import math
import multiprocessing
import statistics
import sys
import time
from concurrent.futures import ProcessPoolExecutor

if sys.version_info < (3, 11):
    raise SystemExit("请使用 Python 3.11 或更新版本。")


# 第 1 课   先看两次等待能不能重叠。
async def lesson1():
    async def search(name, delay):
        print(f"  {(time.perf_counter() - start)*1000:6.1f} ms   发出{name}请求")
        await asyncio.sleep(delay)  # 模拟等待远端结果，当前任务挂起
        print(f"  {(time.perf_counter() - start)*1000:6.1f} ms   收到{name}结果")

    keyword, vector = 0.100, 0.200  # 单位是秒
    print("逐个查询")
    start = time.perf_counter()
    await search("关键词", keyword)
    await search("向量", vector)
    print(f"  总耗时约 {(time.perf_counter()-start)*1000:.1f} ms")

    print("同时调度两个独立查询")
    start = time.perf_counter()
    await asyncio.gather(search("关键词", keyword), search("向量", vector))
    print(f"  总耗时约 {(time.perf_counter()-start)*1000:.1f} ms")


# 第 2 课   先创建协程，再调度。默认任务工厂下观察输出顺序。
async def lesson2():
    async def search():
        print("③ 查询函数开始执行")
        await asyncio.sleep(0.020)
        print("⑤ 查询拿到结果")
        return 3

    pending = search()
    print("① 只调用 search()，得到", type(pending).__name__)
    task = asyncio.create_task(pending)
    print("② 已交给事件循环调度，得到", type(task).__name__)
    await asyncio.sleep(0)  # 明确挂起当前任务，给其他任务一次运行机会
    print("④ 主任务恢复，开始等任务结果")
    hits = await task
    print(f"⑥ 得到 {hits} 条命中")

    async def other():
        print("⑨ 另一个任务开始执行")

    another = asyncio.create_task(other())
    print("⑦ 再等一次已完成的任务")
    again = await task  # 已有结果，本次 await 无须挂起
    print(f"⑧ 直接拿回 {again} 条，查询函数没有重跑")
    await another


# 第 3 课   A 要按时醒来，B 在同一个事件循环里做另一件事。
async def lesson3():
    target, offset, duration = 0.005, 0.001, 0.100

    async def probe():
        start = time.perf_counter()
        await asyncio.sleep(target)
        elapsed = time.perf_counter() - start
        print(f"  A 预定 {target*1000:.0f} ms 后醒来，实际 {elapsed*1000:.1f} ms，"
              f"偏差 {(elapsed-target)*1000:+.1f} ms")

    async def background(mode):
        await asyncio.sleep(offset)
        if mode == "异步等待":
            await asyncio.sleep(duration)
        elif mode == "同步等待":
            time.sleep(duration)  # 故意阻塞，观察另一项任务受何影响
        else:
            deadline = time.perf_counter() + duration
            while time.perf_counter() < deadline:
                pass  # 故意让 CPU 忙一小段时间，期间不挂起

    for mode in ("异步等待", "同步等待", "连续计算"):
        print(f"B 在约 {offset*1000:.0f} ms 时开始{mode}，持续约 {duration*1000:.0f} ms")
        await asyncio.gather(probe(), background(mode))
    print("这里只测 A 恢复的时刻。整组任务还需等 B 完成。计时偏差也可能包含系统调度等开销。")


def _count_scores(n):
    """模拟纯 Python 打分。子进程需要能按名字导入这个顶层函数。"""
    total = 0
    for i in range(n):
        total += i % 97
    return total


async def lesson4():
    loop = asyncio.get_running_loop()
    n = 2_500_000

    async def observe(mode):
        alarm = loop.create_future()
        start = loop.time()
        loop.call_later(0.020, lambda: alarm.set_result(loop.time()))
        if mode == "主线程等待":
            time.sleep(0.100)  # 模拟只能同步调用的阻塞 I/O
        elif mode == "线程池等待":
            await asyncio.to_thread(time.sleep, 0.100)
        elif mode == "主线程计算":
            _count_scores(n)
        else:
            await loop.run_in_executor(pool, _count_scores, n)
        elapsed = (loop.time() - start) * 1000
        fired = ((await alarm) - start) * 1000
        print(f"  {mode}  工作耗时 {elapsed:6.1f} ms  闹钟在第 {fired:6.1f} ms 响起")

    # 先启动工作进程，不把首次启动的开销计入对比。
    with ProcessPoolExecutor(max_workers=1, mp_context=multiprocessing.get_context("spawn")) as pool:
        await loop.run_in_executor(pool, _count_scores, 1)
        for mode in ("主线程等待", "线程池等待", "主线程计算", "进程池计算"):
            await observe(mode)
    print("闹钟能否按时响，反映事件循环能否及时处理其他事。单次工作未必更快。")
    print("在启用 GIL 的 CPython 中，多个线程通常无法并行执行纯 Python 字节码。")


async def lesson5():
    limit = 2
    print(f"下游同时可用名额 {limit}，获得名额后设置 100 ms 超时。")
    gate = asyncio.Semaphore(limit)
    active = peak = 0
    start = time.perf_counter()

    async def request(name, delay_ms):
        nonlocal active, peak
        async with gate:  # 离开时自动归还名额，即使发生超时或取消
            active += 1
            peak = max(peak, active)
            waited = (time.perf_counter() - start) * 1000
            print(f"  {name} 在第 {waited:5.1f} ms 进入，同时处理 {active} 个")
            try:
                async with asyncio.timeout(0.100):
                    await asyncio.sleep(delay_ms / 1000)
                return f"{name} 完成"
            except TimeoutError:
                return f"{name} 超时"
            finally:
                active -= 1

    jobs = [("A", 40), ("B", 180), ("C", 50), ("D", 40)]
    results = await asyncio.gather(*(request(name, ms) for name, ms in jobs))
    print("  " + "，".join(results))
    print(f"  并发峰值 {peak}，结束后仍在处理 {active} 个")
    print("超时会取消本地的这次等待。远端任务能否停止取决于下游。")


async def lesson6():
    print("快请求耗时 20 ms，慢请求耗时 500 ms。")
    print("  慢请求数     均值      P50      P95      P99   （毫秒）")
    for slow in (9, 11):
        samples = sorted([20] * (1000 - slow) + [500] * slow)

        def percentile(p):
            rank = math.ceil(len(samples) * p / 100)
            return samples[rank - 1]  # Python 下标从 0 开始

        mean = statistics.mean(samples)
        print(f"  {slow:6}   {mean:7.2f}  {percentile(50):7}  {percentile(95):7}  {percentile(99):7}")
    print("P99 能提示慢请求的存在。要找到原因，还得看请求各阶段的耗时。")


async def lesson7():
    async def retrieve(name, delay_ms, docs, budget_ms):
        try:
            async with asyncio.timeout(budget_ms / 1000):
                await asyncio.sleep(delay_ms / 1000)  # 模拟外部检索服务
                return docs, f"{name}成功"
        except TimeoutError:
            return [], f"{name}超时"

    async def run(label, concurrent, vector_budget=300):
        start = time.perf_counter()
        # 每次请求用相同的数据和耗时。创建协程对象时，检索尚未开始。
        keyword = retrieve("关键词", 60, ["文档甲", "文档乙"], 300)
        vector = retrieve("向量", 120, ["文档乙", "文档丙"], vector_budget)
        if concurrent:
            results = await asyncio.gather(keyword, vector)
        else:
            results = [await keyword, await vector]

        merged = list(dict.fromkeys(doc for docs, _ in results for doc in docs))
        status = "，".join(state for _, state in results)
        if merged:
            await asyncio.sleep(0.080)  # 模拟生成，依赖已经合并的材料
            outcome = "参考" + "、".join(merged)
        else:
            outcome = "没有可用材料，跳过生成"
        elapsed = (time.perf_counter() - start) * 1000
        print(f"  {label}  {elapsed:5.1f} ms  {status}，{outcome}")

    await run("串行", False)
    await run("并发", True)
    await run("降级", True, vector_budget=50)


# 每课的文字材料放在实验后面，方便先读短函数、独立预测。
# 依次是主题、概念、预测、改动和复盘。
COURSE = [
    (
        "两次查询能否一起等",
        "一个请求会花时间做计算，也会等外部系统回复。I/O 指输入与输出。\n"
        "这里把两路远程检索简化成两次异步等待。并发能让两段等待重叠。\n"
        "并行则强调多个执行单元在同一时刻做事。这个实验只需一个事件循环线程。",
        "关键词查询用 100 ms，向量查询用 200 ms。逐个等和一起等，各用多久？",
        "把 keyword 改为 0.300，先算差值。假如向量查询依赖关键词结果，还能一起开始吗？",
        "逐个等约 300 ms，一起等约 200 ms。看第二个请求在第一个结果回来前还是回来后发出。\n"
        "改后分别约 500 和 300 ms。若存在依赖，第二步最早也得等第一步结果。\n"
        "真正的检索服务还有连接池、排队和计算成本，并发也可能增加竞争。"
    ),
    (
        "协程、任务与 await",
        "async def 定义协程函数。调用它会创建协程对象，保存一段可以暂停、继续的执行过程。\n"
        "Task 把协程交给事件循环调度。await 表示当前代码需要这个结果。\n"
        "等待尚未完成的任务时，当前任务可以挂起。结果已经就绪时可以接着往下执行。",
        "函数体在调用 search() 时就会执行吗？再次 await 已完成的任务会重查吗？",
        "在 again = await task 前面加一行 await asyncio.sleep(0)，看 ⑧ 和 ⑨ 的顺序。",
        "默认调度下，①② 先出现，主任务挂起后才看到 ③。第一次 await task 等到 ⑤ 才能继续。\n"
        "⑦ 后直接取到已有结果，查询只执行一次。插入 sleep(0) 后另一任务有机会先打印 ⑨。\n"
        "记住是否真的挂起比记住输出编号更重要。不要让业务正确性依赖碰巧的调度顺序。"
    ),
    (
        "数据到了，谁来继续执行",
        "事件循环在一个线程里轮流执行已就绪的任务与回调。正在执行的一段代码若一直不让出线程，\n"
        "同一循环中的其他任务就得等。这里用定时唤醒模拟希望处理数据的时刻。",
        "A 希望 5 ms 后醒来。B 在约 1 ms 时开始工作 100 ms。三种 B 各会让 A 等多久？",
        "把 target 改成 0.120，保持 B 不变。比较三组偏差，再把 target 改回去。",
        "异步等待期间，A 往往能在约 5 ms 时恢复。同步等待和连续计算都可能让它等到约 101 ms。\n"
        "同步等待只占住当前线程，未必大量消耗 CPU。改为 120 ms 时，B 通常在 A 到期前结束。\n"
        "真实服务要分别记录发出、远端处理、本地数据可读与应用恢复等时刻。\n"
        "只看数据库内部执行时间与总耗时之差，无法确认其余时间都花在调度上。"
    ),
    (
        "线程、进程与 GIL",
        "进程有自己的内存空间。一个进程里可以有多个线程，它们共享进程内的数据。\n"
        "在启用全局解释器锁（GIL）的 CPython 中，同一解释器通常一次只能由一个线程执行 Python 字节码。\n"
        "同一事件循环被长任务占用是另一个问题，即使去掉 GIL，那个线程也要等当前工作让出执行权。",
        "20 ms 的闹钟和 100 ms 的工作一起开始。哪种安排能让闹钟先响？",
        "比较工作耗时和响铃时刻。若计算比 20 ms 短，调大 n 后再试。",
        "直接在循环里同步等待或持续计算时，闹钟只能在工作让出线程后运行。\n"
        "把阻塞 I/O 放在线程池、把较重的纯 Python 计算交给独立进程，循环就有机会及时响应。\n"
        "本例预热了进程池。真实服务还要计入进程启动和数据传输成本。这里没有测量多核加速比。"
    ),
    (
        "限并发、超时与取消",
        "Semaphore 相当于固定数量的使用名额。async with 在进入时申请，在退出时归还。\n"
        "timeout 只覆盖它包住的那段代码。触发时会请求取消，退出超时上下文后可捕获 TimeoutError。",
        "四个请求抢两个名额。排队算在 100 ms 里吗？超时后名额还能用吗？",
        "先把 limit 改为 1。再把超时范围移到申请名额之前，思考谁可能在排队时超时。",
        "原程序先拿名额，随后才开始计时。B 在等待下游时超时，finally 和上下文管理器负责清理。\n"
        "若只有一个名额且按 A、B、C、D 进入，D 约在 40 + 100 + 50 = 190 ms 时进入。\n"
        "如果要限制含排队的总时间，超时范围应覆盖进入信号量这一步，异常也要在外层接住。\n"
        "取消是协作式的。阻塞事件循环时，超时处理本身也可能推迟。"
    ),
    (
        "从平均耗时到 P99",
        "延迟表示一次请求花多久，吞吐量表示单位时间完成多少请求。P99 描述延迟分布的高端。\n"
        "这里采用最近秩法。把 1000 次耗时从短到长排好，取第 990 个值作为 P99。",
        "快请求用 20 ms，慢请求用 500 ms。慢请求从 9 个增到 11 个，均值和 P99 各变多少？",
        "在 (9, 11) 中间补上 10，再考虑怎样比较不同时间窗的原始样本。",
        "均值从 24.32 增至 25.28 ms。9 个慢请求时有 991 个快请求，11 个时只有 989 个。\n"
        "所以 P99 从 20 跳到 500 ms。恰好 10 个慢请求时，第 990 个仍然是快请求。\n"
        "监控系统可能使用插值或直方图估计。跨时间窗合并时应合并样本或兼容的分桶，再求分位数。"
    ),
    (
        "把两路检索接到 Agent",
        "关键词检索和向量检索只依赖同一份输入。去重需要两路结果或明确的超时状态。\n"
        "最后一步根据可用材料生成答案，固定耗时 80 ms。降级表示部分检索失败后仍保留可用结果。",
        "两路检索分别耗时 60 和 120 ms。必须等合并后才能生成，哪段时间可以节约？",
        "把向量检索的超时预算恢复到 200 ms。比较耗时、引用文档和两路状态。",
        "理想串行耗时 60 + 120 + 80 = 260 ms，并发约 120 + 80 = 200 ms。\n"
        "向量预算只有 50 ms 时，关键词结果仍要等到第 60 ms，生成后约 140 ms，代价是丢失文档丙。\n"
        "提高预算能恢复材料。实际是否允许降级要看业务要求，还应向使用者说明缺了哪路资料。\n"
        "结课自测　画出依赖关系，标明排队、外部等待、恢复与计算，再决定在哪里加监控。"
    ),
]
LESSONS = [lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("lesson", nargs="?", default="1", choices=["list", "all", *"1234567"], help="课号、目录或全部")
    parser.add_argument("--answer", action="store_true", help="显示本课推理和练习参考答案")
    parser.add_argument("--code", action="store_true", help="在运行前显示本课的实验代码")
    args = parser.parse_args()
    if args.lesson == "list":
        print(__doc__)
        for number, item in enumerate(COURSE, 1):
            print(f"  {number}   {item[0]}")
        return
    numbers = range(1, 8) if args.lesson == "all" else [int(args.lesson)]
    command = "py -3" if sys.platform == "win32" else "python3"
    for number in numbers:
        run = LESSONS[number - 1]
        topic, concept, question, change, solution = COURSE[number - 1]
        print(f"\n第 {number} 课   {topic}\n")
        print(concept)
        print("\n先预测  ", question)
        if args.code:
            if number == 4:
                print(inspect.getsource(_count_scores))
            print(inspect.getsource(run))
        if args.lesson != "all" and not args.answer and sys.stdin and sys.stdin.isatty():
            try:
                input("写下你的预测，或直接按回车运行实验  ")
            except EOFError:
                pass
        print("\n实验记录")
        asyncio.run(run())
        print("\n动手改  ", change)
        if args.answer:
            print("\n参考推理\n" + solution)
        else:
            print(f"查看推理  {command} asyncio_lab.py {number} --answer")
        if args.lesson != "all" and number < 7:
            print(f"下一课    {command} asyncio_lab.py {number+1}")


if __name__ == "__main__":  # 启动子进程时避免重复执行课程入口
    main()

# 延伸阅读 · Python 官方文档
# 协程与任务   https://docs.python.org/zh-cn/3/library/asyncio-task.html
# 调试与阻塞   https://docs.python.org/zh-cn/3/library/asyncio-dev.html
# 线程与 GIL   https://docs.python.org/zh-cn/3/library/threading.html
# 执行器       https://docs.python.org/zh-cn/3/library/asyncio-eventloop.html#executing-code-in-thread-or-process-pools
# 信号量       https://docs.python.org/zh-cn/3/library/asyncio-sync.html#semaphore
