(function () {
  var $ = function (id) { return document.getElementById(id); };
  var TAPS = 3;
  var HINTS = ['상자를 세 번 두드려 보세요', '두 번 더 두드려 보세요', '한 번만 더!'];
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
  $('hint').textContent = HINTS[0];
  $('sealed').hidden = false;

  var taps = 0;
  $('box').addEventListener('click', function () {
    if (taps >= TAPS) return;
    taps++;
    var box = $('box');
    if (taps < TAPS) {
      $('hint').textContent = HINTS[taps];
      box.classList.remove('shake');
      void box.offsetWidth; // 애니메이션을 처음부터 다시 재생
      box.classList.add('shake');
      box.style.setProperty('--lift', taps * -7 + 'px');
      return;
    }
    $('hint').textContent = '';
    box.classList.remove('shake');
    box.classList.add('open');
    if (!calm) confetti();
    setTimeout(function () {
      $('sealed').hidden = true;
      $('opened').hidden = false;
      $('opened').focus();
    }, calm ? 0 : 900);
  });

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
