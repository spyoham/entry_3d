// 시각 계산만 모아 둔 곳 (시험하기 쉽게 따로 둔다).
(() => {
  // 서버 시계 - 내 시계를 구한다.
  // Date 헤더는 초 단위라 한 번으로는 1초까지만 안다. 서버의 초가 바뀌는 순간을 노려 보내면
  // "넘어갔나 아닌가"로 범위가 절반씩 줄어든다.
  function estimate(samples) {
    const ok = samples.filter((p) => Number.isFinite(p.date) && p.got > p.sent);
    if (!ok.length) return null;
    const rtt = Math.min(...ok.map((p) => p.got - p.sent));
    let lo = -Infinity;
    let hi = Infinity;
    for (const p of ok) {
      if (p.got - p.sent > rtt + 12) continue; // 늦게 온 답은 서버가 본 순간을 알 수 없다
      const mid = (p.sent + p.got) / 2;
      lo = Math.max(lo, p.date - mid);
      hi = Math.min(hi, p.date + 1000 - mid);
    }
    return { offset: (lo + hi) / 2, error: Math.abs(hi - lo) / 2, rtt };
  }

  // 다음 시계 요청을 보낼 순간: 짐작한 서버 시계로 초가 바뀔 때 닿게 한다.
  function nextProbe(est, now) {
    const arrive = now + 300 + est.rtt / 2 + est.offset;
    return Math.ceil(arrive / 1000) * 1000 - est.rtt / 2 - est.offset;
  }

  // 이보다 긴 것은 요청이 어딘가에 붙잡혔던 것이다. 배우면 다음 글을 몇 초나 일찍 보내게 된다.
  const LAG_MAX = 1000;

  // 보내고 나서 서버가 글의 시각을 적을 때까지 걸리는 시간.
  // 시험 글로 배운 값 가운데 가장 짧은 것을 쓴다 (길게 잡으면 정각보다 일러질 수 있다).
  function lagOf(learned, rtt) {
    const l = learned.filter((x) => x < LAG_MAX).slice(-5);
    if (l.length >= 2) return Math.min(...l);
    return Math.min(rtt / 2, ...l);
  }

  // 내 시계로 언제 보내야 서버 시계 target + margin에 적히는가
  const sendAt = (target, margin, est, lag) => target + margin - est.offset - lag;

  globalThis.OnTimeTiming = { estimate, nextProbe, lagOf, sendAt, LAG_MAX };
})();
