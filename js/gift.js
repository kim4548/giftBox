(function () {
  var $ = function (id) { return document.getElementById(id); };
  // 1단계 난이도. SECONDS초 안에 TAPS번 두드리면 2단계(말씀 맞추기)로 간다.
  var TAPS = 30;
  var SECONDS = 3;
  // 2단계 난이도. 화면이 나오고 READY_SECONDS초 뒤에 시작해서,
  // VERSE_SECONDS초를 넘기거나 모두 합쳐 MISSES번 틀리면 1단계로 돌아간다.
  var READY_SECONDS = 2;
  var VERSE_SECONDS = 5;
  var MISSES = 2;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 다른 선물 QR로 주소의 # 뒤만 바뀐 경우
  window.addEventListener('hashchange', function () { location.reload(); });

  var gift = GiftCodec.decode(location.hash.slice(1));
  var image = null;
  if (gift) {
    try { image = GiftCodec.drawBarcode(gift.format, gift.code); } catch (e) { image = null; }
  }
  if (!image) { $('empty').hidden = false; return; }

  $('title').textContent = gift.to ? gift.to + '님, 선물이 도착했어요' : '선물이 도착했어요';
  $('message').textContent = gift.message;
  $('message').hidden = !gift.message;
  $('product').textContent = gift.product || '상품권';
  $('barcode').src = image;
  $('barcode').alt = '상품권 바코드, 번호 ' + gift.code;
  $('sealed').hidden = false;

  var box = $('box');
  function lift(progress) { box.style.setProperty('--lift', progress * -28 + 'px'); }
  function tilt(deg) { if (!calm) box.style.setProperty('--tilt', deg + 'deg'); }

  /* 두 단계가 함께 쓰는 초시계 */
  var clock = 0, endsAt = 0; // clock 번호가 바뀌면 돌고 있던 초시계는 멈춘다

  function startClock(seconds, timeUp) {
    var id = ++clock;
    endsAt = performance.now() + seconds * 1000;
    requestAnimationFrame(function tick() {
      if (id !== clock) return;
      var left = Math.max(0, endsAt - performance.now());
      showTime(left / 1000, seconds);
      if (left > 0) requestAnimationFrame(tick);
      else timeUp();
    });
  }
  function stopClock() { clock++; }
  function showTime(left, seconds) {
    $('time').textContent = left.toFixed(1) + '초';
    $('bar').style.transform = 'scaleX(' + left / seconds + ')';
  }

  /* 1단계: 빨리 두드리기 */
  var taps, state; // ready(첫 터치 대기) → running → rest(실패 후 잠깐 쉼) 또는 done

  function readyTaps() {
    state = 'ready';
    taps = 0;
    box.classList.remove('rest');
    lift(0);
    showCount();
    showTime(SECONDS, SECONDS);
  }
  function showCount() { $('count').textContent = taps + ' / ' + TAPS; }

  function hit() {
    if (state === 'ready') {
      state = 'running';
      $('hint').textContent = '';
      startClock(SECONDS, failTaps);
    }
    if (state !== 'running' || performance.now() >= endsAt) return;
    taps++;
    showCount();
    lift(taps / TAPS / 2);
    tilt((taps % 2 ? -1 : 1) * (2 + 4 * taps / TAPS));
    if (taps >= TAPS) passTaps();
  }
  function failTaps() {
    state = 'rest';
    tilt(0);
    box.classList.add('rest');
    $('hint').textContent = '아쉬워요, ' + taps + '번! 다시 두드리면 ' + SECONDS + '초가 새로 시작돼요.';
    setTimeout(readyTaps, 1000); // 남은 손놀림이 바로 다음 판을 시작하지 않게 잠깐 쉰다
  }
  function passTaps() {
    state = 'done';
    stopClock();
    tilt(0);
    box.disabled = true;
    $('hint').textContent = '성공! 이제 말씀을 완성하면 상자가 열려요.';
    setTimeout(startVerse, 1200); // 두드리던 손이 새로 나온 카드를 누르지 않게 기다린다
  }

  // click은 여러 손가락으로 두드리면 빠지는 횟수가 생겨서 pointerdown으로 센다.
  box.addEventListener('pointerdown', function (e) { if (e.button === 0) hit(); });
  // 키보드와 화면 낭독기는 detail이 0인 click만 보낸다. 엔터를 누르고 있는 것은 세지 않는다.
  box.addEventListener('click', function (e) { if (e.detail === 0) hit(); });
  box.addEventListener('keydown', function (e) { if (e.repeat) e.preventDefault(); });

  function startTaps() {
    $('stage').textContent = '1단계. ' + SECONDS + '초 안에 ' + TAPS + '번 두드리기';
    $('hint').textContent = '양손 엄지로 상자를 빠르게 두드려 보세요.\n첫 터치부터 시간을 재요.';
    $('verse').hidden = true;
    $('cards').hidden = true;
    $('sealed').classList.remove('solving');
    box.disabled = false;
    readyTaps();
  }
  startTaps();

  /* 2단계: 말씀 순서 맞추기 (cp/mg 말씀 정원의 카드 게임) */
  // 1단계로 돌아갔다 와도 같은 말씀이 나와야 외워서 풀 수 있으므로 한 번만 고른다.
  var verse = GIFT_VERSES[Math.floor(Math.random() * GIFT_VERSES.length)];

  function startVerse() {
    var words = verse[1].split(' ');
    var placed = 0, misses = 0, lastMiss = null, missedAt = 0;
    var phase = 'ready'; // ready(시작 전, 카드를 읽기만 함) → running → over(완성 또는 실패)

    $('stage').textContent = '2단계. ' + VERSE_SECONDS + '초 안에 말씀 맞추기';
    $('ref').textContent = verse[0];
    $('hint').textContent = READY_SECONDS + '초 뒤 ' + VERSE_SECONDS + '초 카운트다운 시작';
    showTime(VERSE_SECONDS, VERSE_SECONDS);
    $('verse').hidden = false;
    $('cards').hidden = false;
    $('sealed').classList.add('solving');

    $('cards').classList.remove('rest');
    $('cards').replaceChildren();
    shuffled(words).forEach(function (word) {
      var card = document.createElement('button');
      card.type = 'button';
      card.textContent = word;
      card.addEventListener('click', function () { pick(card); });
      $('cards').append(card);
    });

    // 완성된 구절만큼 자리를 미리 잡아, 푸는 동안 카드가 밀리지 않게 한다.
    $('slots').style.minHeight = '';
    drawSlots(words.length);
    $('slots').style.minHeight = $('slots').offsetHeight + 'px';
    drawSlots(0);
    window.scrollTo(0, 0);
    $('ref').focus({ preventScroll: true });
    setTimeout(function () {
      phase = 'running';
      $('hint').textContent = '시작! 순서대로 카드를 누르세요.';
      startClock(VERSE_SECONDS, function () { fail('시간이 다 됐어요. 1단계부터 다시!'); });
    }, READY_SECONDS * 1000);

    function drawSlots(count) {
      $('slots').replaceChildren.apply($('slots'), words.map(function (word, i) {
        var slot = document.createElement('span');
        if (i < count) slot.textContent = word;
        else slot.className = i === count ? 'blank next' : 'blank';
        return slot;
      }));
    }

    function pick(card) {
      if (phase !== 'running' || performance.now() >= endsAt || card.classList.contains('used')) return;
      if (card.textContent !== words[placed]) {
        if (card === lastMiss && performance.now() - missedAt < 400) return; // 같은 카드를 따닥 누른 것은 한 번으로 센다
        lastMiss = card;
        missedAt = performance.now();
        card.classList.remove('bad');
        void card.offsetWidth; // 애니메이션을 처음부터 다시 재생
        card.classList.add('bad');
        misses++;
        if (misses >= MISSES) fail(MISSES + '번 틀렸어요. 1단계부터 다시!');
        else $('hint').textContent = (MISSES - misses) + '번 더 틀리면 1단계로 돌아가요.';
        return;
      }
      card.classList.add('used');
      placed++;
      drawSlots(placed);
      lift(0.5 + placed / words.length / 2);
      if (placed < words.length) {
        $('hint').textContent = '좋아요. ' + (words.length - placed) + '개 남았어요.';
        return;
      }
      phase = 'over';
      stopClock();
      $('hint').textContent = '말씀을 완성했어요!';
      setTimeout(openBox, 1600); // 완성된 말씀을 읽을 시간
    }

    function fail(reason) {
      phase = 'over';
      stopClock();
      $('hint').textContent = reason;
      $('cards').classList.add('rest');
      setTimeout(function () {
        startTaps();
        window.scrollTo(0, 0);
        box.focus({ preventScroll: true });
      }, 1600);
    }
  }

  function shuffled(words) {
    var mix = words.slice(), tries = 0;
    do {
      for (var i = mix.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), keep = mix[i];
        mix[i] = mix[j]; mix[j] = keep;
      }
    } while (mix.join(' ') === words.join(' ') && ++tries < 20); // 처음부터 정답 순서면 다시 섞는다
    return mix;
  }

  /* 열기 */
  function openBox() {
    $('stage').textContent = '';
    $('hint').textContent = '';
    $('meter').hidden = true;
    $('verse').hidden = true;
    $('cards').hidden = true;
    $('sealed').classList.remove('solving');
    window.scrollTo(0, 0);
    box.classList.add('open');
    if (!calm) confetti();
    setTimeout(function () {
      $('sealed').hidden = true;
      $('opened').hidden = false;
      $('opened').focus();
    }, calm ? 0 : 900);
  }

  function confetti() {
    var canvas = $('confetti'), ctx = canvas.getContext('2d');
    var ratio = window.devicePixelRatio || 1;
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    var colors = ['#E4572E', '#F2B632', '#2B4C9B', '#E77FA3', '#FFFFFF'];
    var bits = [];
    for (var i = 0; i < 130; i++) {
      bits.push({
        x: w / 2, y: h * 0.5,
        vx: (Math.random() - 0.5) * 13, vy: -6 - Math.random() * 13,
        size: 7 + Math.random() * 9, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length]
      });
    }
    var last = performance.now(), start = last;
    requestAnimationFrame(function frame(now) {
      var step = Math.min((now - last) / 16.7, 3);
      last = now;
      ctx.clearRect(0, 0, w, h);
      bits.forEach(function (b) {
        b.vy += 0.35 * step; b.vx *= 0.99;
        b.x += b.vx * step; b.y += b.vy * step; b.turn += b.spin * step;
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(b.turn);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.7);
        ctx.restore();
      });
      if (now - start < 4000) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    });
  }
})();
